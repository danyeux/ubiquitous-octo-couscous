import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createHmac, randomUUID } from 'crypto';

/**
 * GET /api/qr-token?programId=...
 *
 * Generates a server-side QR token for a business's loyalty program.
 * The AES key never leaves the server — browser only receives the URL string.
 *
 * Token format: HMAC_SHA256(aes_key, "qr_" + business_id + nonce)
 * URL format: {STAMP_URL}/s?uid=qr_{businessId}&ctr={nonce}&cmac={hmac}
 *
 * NOTE: NEXT_PUBLIC_STAMP_URL is the customer-facing root domain (where /s
 * lives). It is NOT the app subdomain — physical QR codes printed in shops
 * encode this URL, so it must remain stable on the marketing root host.
 */
export async function GET(request: NextRequest) {
  const programId = request.nextUrl.searchParams.get('programId');

  if (!programId) {
    return NextResponse.json({ error: 'programId is required' }, { status: 400 });
  }

  // Verify authenticated business owner
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Verify the program belongs to the user's business
  const { data: program } = await supabase
    .from('loyalty_programs')
    .select('id, business_id')
    .eq('id', programId)
    .single();

  if (!program) {
    return NextResponse.json({ error: 'Program not found' }, { status: 404 });
  }

  // Verify ownership
  const { data: business } = await supabase
    .from('businesses')
    .select('id, owner_id')
    .eq('id', program.business_id)
    .eq('owner_id', user.id)
    .single();

  if (!business) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const businessId = program.business_id;

  // Fetch AES key from Vault via admin client (service role)
  const admin = createAdminClient();
  const { data: aesKeyHex, error: keyError } = await admin.rpc('get_business_aes_key', {
    p_business_id: businessId,
  });

  if (keyError || !aesKeyHex) {
    console.error('Failed to retrieve AES key:', keyError?.message);
    return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
  }

  // Generate token: nonce (UUID) + timestamp + HMAC_SHA256
  const nonce = randomUUID();
  const timestamp = Math.floor(Date.now() / 1000);
  const message = `qr_${businessId}${nonce}${timestamp}`;
  const hmac = createHmac('sha256', Buffer.from(aesKeyHex, 'hex'))
    .update(message)
    .digest('hex');

  // Build the stamp URL (timestamp included for server-side expiry check).
  // STAMP_URL is the marketing root host because /s is served there.
  const stampHost = process.env.NEXT_PUBLIC_STAMP_URL || 'https://bonuscard.cz';
  const stampUrl = `${stampHost}/s?uid=qr_${businessId}&ctr=${nonce}&ts=${timestamp}&cmac=${hmac}`;

  return NextResponse.json({
    url: stampUrl,
    nonce,
    generatedAt: Date.now(),
  });
}
