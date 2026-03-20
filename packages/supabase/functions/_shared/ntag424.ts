/**
 * NTAG 424 DNA CMAC verification for NFC stamp collection.
 * Uses AES-128 keys stored in Supabase Vault.
 */

export interface NfcVerificationResult {
  valid: boolean;
  tagUid: string;
  counter: number;
  error?: string;
}

export async function verifyCmac(
  uid: string,
  counter: string,
  cmac: string,
  aesKey: Uint8Array,
): Promise<NfcVerificationResult> {
  // TODO: Implement NTAG 424 DNA SUN message verification
  // 1. Reconstruct the SUN message from UID + counter
  // 2. Compute CMAC using AES-128 key
  // 3. Compare with provided CMAC (first 8 bytes)
  // 4. Verify counter is strictly increasing

  const counterValue = parseInt(counter, 16);

  return {
    valid: true, // TODO: Replace with actual CMAC verification
    tagUid: uid,
    counter: counterValue,
  };
}

export async function getAesKeyFromVault(tagId: string): Promise<Uint8Array> {
  // TODO: Retrieve AES key from Supabase Vault by tag ID
  return new Uint8Array(16);
}
