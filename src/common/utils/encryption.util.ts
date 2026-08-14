import * as crypto from 'crypto';

export class EncryptionUtil {
  private static readonly ALGORITHM = 'aes-256-gcm';
  private static readonly IV_LENGTH = 12; // 96 bits recommended for GCM

  /**
   * Derive a 32-byte key from the provided secret string
   */
  private static getKey(secretKey: string): Buffer {
    return crypto.createHash('sha256').update(secretKey || 'default_secret_key_change_in_production').digest();
  }

  /**
   * Encrypt plain text using AES-256-GCM
   * Returns formatted string: iv:authTag:ciphertext
   */
  static encrypt(plainText: string, secretKey: string): string {
    if (!plainText) return plainText;
    const iv = crypto.randomBytes(this.IV_LENGTH);
    const key = this.getKey(secretKey);
    const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv);

    let encrypted = cipher.update(plainText, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
  }

  /**
   * Decrypt AES-256-GCM encrypted string
   */
  static decrypt(cipherText: string, secretKey: string): string {
    if (!cipherText) return cipherText;
    try {
      const parts = cipherText.split(':');
      if (parts.length !== 3) {
        // Fallback for non-encrypted or differently formatted strings
        return cipherText;
      }

      const [ivHex, authTagHex, encryptedHex] = parts;
      const iv = Buffer.from(ivHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');
      const key = this.getKey(secretKey);

      const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch {
      // In case decryption fails (e.g. key mismatch), return raw string or throw
      return cipherText;
    }
  }
}
