export function createPlacesSessionToken(): string {
  // 16 random bytes -> 32 hex chars. This satisfies SESSION_TOKEN_RE while
  // staying compatible with non-HTTPS dev hosts where randomUUID can throw.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}
