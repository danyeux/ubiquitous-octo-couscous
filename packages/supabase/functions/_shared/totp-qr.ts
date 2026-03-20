/**
 * TOTP-based QR code verification.
 * QR codes rotate every 30 seconds and are single-use (enforced via Redis).
 */

export interface QrVerificationResult {
  valid: boolean;
  programId: string;
  error?: string;
}

export function generateTotp(secret: string, timeStep: number = 30): string {
  const counter = Math.floor(Date.now() / 1000 / timeStep);
  // TODO: Implement HMAC-SHA1 based TOTP generation
  return `${counter}-${secret.slice(0, 6)}`;
}

export function verifyTotp(
  code: string,
  secret: string,
  timeStep: number = 30,
  window: number = 1,
): boolean {
  const currentStep = Math.floor(Date.now() / 1000 / timeStep);

  for (let i = -window; i <= window; i++) {
    const expected = `${currentStep + i}-${secret.slice(0, 6)}`;
    if (code === expected) return true;
  }

  return false;
}

export async function checkSingleUse(
  redisUrl: string,
  redisToken: string,
  code: string,
): Promise<boolean> {
  // TODO: Check Redis for single-use enforcement
  // SET code "used" EX 60 NX — returns OK if not previously set
  const response = await fetch(`${redisUrl}/set/${code}/used/EX/60/NX`, {
    headers: { Authorization: `Bearer ${redisToken}` },
  });
  const data = await response.json();
  return data.result === 'OK';
}
