import { NextRequest, NextResponse } from 'next/server';
import { escapeHtml } from '@/lib/request-utils';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const uid = searchParams.get('uid');
  const ctr = searchParams.get('ctr');
  const cmac = searchParams.get('cmac');
  const ts = searchParams.get('ts');

  if (!uid || !ctr || !cmac) {
    return NextResponse.json({ error: 'Invalid stamp link' }, { status: 400 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;

  const isNfc = uid.startsWith('nfc_');
  const isQr = uid.startsWith('qr_');

  if (!isNfc && !isQr) {
    return NextResponse.json({ error: 'Invalid stamp link' }, { status: 400 });
  }

  const edgeFunction = isNfc ? 'collect-nfc' : 'collect-qr';
  const playStoreHref = buildPlayStoreHref({ uid, ctr, cmac, ts });

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/${edgeFunction}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ uid, counter: ctr, cmac, ...(ts ? { ts } : {}) }),
    });

    const result = await response.json();

    if (!response.ok) {
      return new NextResponse(
        renderStampPage({
          success: false,
          message: result.error || 'Stamp collection failed',
          playStoreHref,
        }),
        {
          status: response.status,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        },
      );
    }

    return new NextResponse(
      renderStampPage({
        success: true,
        message: 'Stamp collected!',
        result,
        playStoreHref,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      },
    );
  } catch {
    return new NextResponse(
      renderStampPage({
        success: false,
        message: 'Something went wrong. Please try again.',
        playStoreHref,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      },
    );
  }
}

function buildPlayStoreHref({
  uid,
  ctr,
  cmac,
  ts,
}: {
  uid: string;
  ctr: string;
  cmac: string;
  ts: string | null;
}) {
  const referrer = new URLSearchParams({ uid, ctr, cmac });
  if (ts) referrer.set('ts', ts);

  return `https://play.google.com/store/apps/details?id=com.bonuscard.app&referrer=${encodeURIComponent(referrer.toString())}`;
}

function renderStampPage(opts: {
  success: boolean;
  message: string;
  playStoreHref: string;
  result?: Record<string, unknown>;
}) {
  const { success, message, result, playStoreHref } = opts;
  const safeMessage = escapeHtml(message);
  const safePlayStoreHref = escapeHtml(playStoreHref);
  const emoji = success ? '&#10004;' : '&#10060;';
  const color = success ? '#16a34a' : '#dc2626';
  const stampsInfo =
    result?.stamps_collected != null
      ? `<p style="font-size:1.125rem;margin-top:0.5rem">${escapeHtml(String(result.stamps_collected))} stamps collected</p>`
      : '';
  const rewardInfo = result?.reward_granted
    ? '<p style="font-size:1.125rem;color:#ca8a04;margin-top:0.5rem">You earned a reward.</p>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>BonusCard</title>
  <style>
    body{margin:0;font-family:"Fira Sans",system-ui,sans-serif;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f8fafc;color:#0f172a;text-align:center;padding:24px}
    .card{padding:2rem;max-width:420px;background:#ffffff;border:1px solid #e2e8f0;border-radius:20px;box-shadow:0 12px 40px rgba(15,23,42,.08)}
    .icon{font-size:3rem;color:${color}}
    .cta{display:inline-block;margin-top:1.5rem;padding:0.875rem 1.5rem;background:#2563eb;color:#fff;text-decoration:none;border-radius:0.75rem;font-weight:600}
    .cta:hover{background:#1d4ed8}
    .muted{color:#64748b;margin-top:1rem}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${emoji}</div>
    <h1 style="font-size:1.5rem;margin-top:1rem">${safeMessage}</h1>
    ${stampsInfo}
    ${rewardInfo}
    <a class="cta" href="${safePlayStoreHref}">Open in the Android app</a>
    <p class="muted">If the app is not installed yet, this link preserves the stamp payload through the Play Store referrer.</p>
  </div>
</body>
</html>`;
}
