/**
 * Reward code generation and validation utilities.
 *
 * Generates short, human-readable codes for claimed rewards
 * that can be verified by business staff.
 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes I, O, 0, 1 for readability
const DEFAULT_CODE_LENGTH = 8;

export interface RewardCodeOptions {
  length?: number;
  prefix?: string;
}

/**
 * Generates a unique, human-readable reward code.
 *
 * TODO: Implement cryptographically random code generation.
 */
export function generateRewardCode(options: RewardCodeOptions = {}): string {
  const { length = DEFAULT_CODE_LENGTH, prefix = 'RW' } = options;

  // TODO: Replace with crypto.getRandomValues for production use
  let code = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[randomIndex];
  }

  return `${prefix}-${code}`;
}

/**
 * Validates the format of a reward code.
 *
 * TODO: Add checksum verification for tamper detection.
 */
export function validateRewardCode(code: string): { valid: boolean; error?: string } {
  if (!code || typeof code !== 'string') {
    return { valid: false, error: 'Code is required' };
  }

  const parts = code.split('-');
  if (parts.length !== 2) {
    return { valid: false, error: 'Invalid code format' };
  }

  const [prefix, body] = parts;

  if (!prefix || prefix.length < 1 || prefix.length > 4) {
    return { valid: false, error: 'Invalid prefix length' };
  }

  if (!body || body.length < 4 || body.length > 16) {
    return { valid: false, error: 'Invalid code length' };
  }

  const validChars = new RegExp(`^[${CODE_ALPHABET}]+$`);
  if (!validChars.test(body)) {
    return { valid: false, error: 'Code contains invalid characters' };
  }

  // TODO: Implement checksum verification
  return { valid: true };
}
