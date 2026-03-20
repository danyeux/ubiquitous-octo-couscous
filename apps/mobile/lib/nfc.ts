/**
 * NFC utility functions for NTAG 424 DNA tag reading.
 *
 * NTAG 424 DNA tags encode a URL in their NDEF message containing:
 * - UID (7 bytes hex)
 * - Read counter (3 bytes hex)
 * - CMAC (8 bytes hex)
 */

export interface NfcPayload {
  uid: string;
  counter: number;
  cmac: string;
}

export function parseNfcUrl(url: string): NfcPayload | null {
  try {
    const parsed = new URL(url);
    const uid = parsed.searchParams.get('uid');
    const counter = parsed.searchParams.get('ctr');
    const cmac = parsed.searchParams.get('cmac');

    if (!uid || !counter || !cmac) return null;

    return {
      uid,
      counter: parseInt(counter, 16),
      cmac,
    };
  } catch {
    return null;
  }
}

export function isValidNfcPayload(payload: NfcPayload): boolean {
  return (
    payload.uid.length === 14 &&
    payload.counter >= 0 &&
    payload.cmac.length === 16
  );
}
