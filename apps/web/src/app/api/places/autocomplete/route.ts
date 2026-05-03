import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import {
  autocompletePlaces,
  bindSessionToken,
  UpstreamError,
} from '@/lib/places/client';
import { placesError } from '@/lib/places/errors';
import { checkRateLimit } from '@/lib/places/rate-limit';
import { recordPlacesSeen } from '@/lib/places/session-store';
import { SESSION_TOKEN_RE } from '@/lib/places/types';

const MIN_INPUT = 3;
const MAX_INPUT = 80;

// Strip ASCII control characters (0x00..0x1F + DEL 0x7F) before forwarding to
// Google. Prevents log/header injection and keeps Google's logs clean. Built
// in code (not regex literal) so the source has no embedded control bytes.
function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) out += input[i];
  }
  return out;
}

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return placesError('UNAUTHORIZED');

  const rl = await checkRateLimit({
    key: `places:auto:${user.id}`,
    maxRequests: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) return placesError('RATE_LIMITED');

  let body: { input?: unknown; session_token?: unknown };
  try {
    body = await request.json();
  } catch {
    return placesError('INVALID_REQUEST');
  }

  const rawInput = typeof body.input === 'string' ? body.input : '';
  const input = stripControlChars(rawInput).trim();
  if (input.length < MIN_INPUT || input.length > MAX_INPUT) {
    return placesError('INVALID_REQUEST');
  }

  const sessionToken = typeof body.session_token === 'string' ? body.session_token : '';
  if (!SESSION_TOKEN_RE.test(sessionToken)) {
    return placesError('INVALID_REQUEST');
  }

  const boundToken = bindSessionToken(user.id, sessionToken);

  try {
    const suggestions = await autocompletePlaces({ input, sessionToken: boundToken });
    recordPlacesSeen(user.id, suggestions.map((s) => s.place_id));
    return NextResponse.json({ suggestions });
  } catch (err) {
    if (err instanceof UpstreamError) {
      console.error('[places/autocomplete] upstream error', err.endpoint, err.status);
      return placesError('UPSTREAM_UNAVAILABLE');
    }
    console.error('[places/autocomplete] internal error', err);
    return placesError('INTERNAL_ERROR');
  }
}
