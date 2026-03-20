/**
 * NTAG 424 DNA authentication utilities.
 *
 * These functions handle verification of NFC tag authenticity using
 * the NTAG 424 DNA chip's SUN (Secure Unique NFC) message protocol.
 */

export interface NtagVerificationInput {
  uid: string;
  counter: number;
  cmac: string;
  masterKey: string;
}

export interface NtagVerificationResult {
  valid: boolean;
  uid: string;
  counter: number;
  error?: string;
}

/**
 * Verifies the CMAC (Cipher-based Message Authentication Code) from an NTAG 424 DNA tag.
 *
 * TODO: Implement AES-128 CMAC verification using the SUN message format.
 * The CMAC is calculated over UID + counter using a session key derived from the master key.
 */
export function verifyCmac(input: NtagVerificationInput): NtagVerificationResult {
  // TODO: Implement actual CMAC verification
  // 1. Derive session key from master key and counter
  // 2. Calculate expected CMAC over (UID || counter)
  // 3. Compare with provided CMAC
  return {
    valid: false,
    uid: input.uid,
    counter: input.counter,
    error: 'CMAC verification not yet implemented',
  };
}

/**
 * Derives a session key from the master key and the current counter value.
 *
 * TODO: Implement AES-128 key derivation according to NTAG 424 DNA specification.
 */
export function deriveSessionKey(masterKey: string, counter: number): string {
  // TODO: Implement key derivation using AES-128
  // The session key is derived as: AES_ECB(masterKey, SV)
  // where SV (Session Vector) includes the counter value
  void masterKey;
  void counter;
  return '';
}

/**
 * Validates that the NFC tag counter is strictly increasing to prevent replay attacks.
 *
 * TODO: Implement counter validation against the stored last-known counter value.
 */
export function validateCounter(
  currentCounter: number,
  lastKnownCounter: number
): { valid: boolean; error?: string } {
  if (currentCounter <= lastKnownCounter) {
    return {
      valid: false,
      error: `Counter replay detected: received ${currentCounter}, expected > ${lastKnownCounter}`,
    };
  }

  // TODO: Optionally check for large counter jumps which might indicate tampering
  return { valid: true };
}
