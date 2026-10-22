import crypto from 'crypto';
import "../config/loadEnv";

/**
 * Encryption Service - Handles all data encryption/decryption and hashing
 * Uses AES-256-GCM (authenticated encryption) for modern tokens, with backward compatibility for legacy AES-256-CBC
 */

if (!process.env.ENCRYPTION_KEY) {
  throw new Error("ENCRYPTION_KEY is not set");
}

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
// Derive a uniform 256-bit key buffer using SHA-256
const KEY_BUFFER = crypto.createHash('sha256').update(ENCRYPTION_KEY).digest();

export class EncryptionService {
  /**
   * Encrypt text using authenticated AES-256-GCM
   * Returns: gcm:iv:authTag:ciphertext (all hex encoded)
   */
  static encrypt(text: string): string {
    try {
      const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
      const cipher = crypto.createCipheriv('aes-256-gcm', KEY_BUFFER, iv);
      
      let encrypted = cipher.update(text, 'utf-8', 'hex');
      encrypted += cipher.final('hex');
      const authTag = cipher.getAuthTag().toString('hex');
      
      return `gcm:${iv.toString('hex')}:${authTag}:${encrypted}`;
    } catch (error) {
      console.error('[ENCRYPTION] Encrypt error:', error);
      throw error;
    }
  }

  /**
   * Decrypt text supporting both AES-256-GCM (current) and AES-256-CBC (legacy)
   */
  static decrypt(encryptedText: string): string {
    try {
      if (!encryptedText) throw new Error('Missing encrypted text');

      // 1. Authenticated AES-256-GCM format: gcm:iv:authTag:ciphertext
      if (encryptedText.startsWith('gcm:')) {
        const parts = encryptedText.split(':');
        const [, ivHex, authTagHex, cipherHex] = parts;
        if (!ivHex || !authTagHex || !cipherHex) {
          throw new Error('Invalid GCM encrypted format');
        }

        const decipher = crypto.createDecipheriv('aes-256-gcm', KEY_BUFFER, Buffer.from(ivHex, 'hex'));
        decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
        
        let decrypted = decipher.update(cipherHex, 'hex', 'utf-8');
        decrypted += decipher.final('utf-8');
        return decrypted;
      }

      // 2. Legacy AES-256-CBC format: iv:ciphertext (for backwards compatibility with existing tokens)
      const [iv, encrypted] = encryptedText.split(':');
      if (!iv || !encrypted) {
        throw new Error('Invalid legacy encrypted format');
      }

      // Legacy key buffer used padEnd
      const legacyKeyBuffer = Buffer.from(ENCRYPTION_KEY.padEnd(32, '0').slice(0, 32));
      const decipher = crypto.createDecipheriv(
        'aes-256-cbc',
        legacyKeyBuffer,
        Buffer.from(iv, 'hex')
      );
      
      let decrypted = decipher.update(encrypted, 'hex', 'utf-8');
      decrypted += decipher.final('utf-8');
      
      return decrypted;
    } catch (error) {
      console.error('[ENCRYPTION] Decrypt error:', error);
      throw error;
    }
  }

  /**
   * Hash text using SHA-256
   * One-way hashing for passwords, verification codes, etc.
   */
  static hash(text: string): string {
    return crypto.createHash('sha256').update(text).digest('hex');
  }

  /**
   * Generate random token (for API keys, tokens, etc.)
   */
  static generateToken(length: number = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Verify hash matches original text
   */
  static verifyHash(text: string, hash: string): boolean {
    return this.hash(text) === hash;
  }

  /**
   * Encrypt sensitive user object fields
   */
  static encryptUserData(userData: any): any {
    const encrypted = { ...userData };
    
    // Encrypt sensitive user fields
    if (encrypted.email) {
      encrypted._email_encrypted = this.encrypt(encrypted.email);
      encrypted.email = encrypted.email.split('@')[0] + '@***'; // Mask in logs
    }
    
    if (encrypted.phone) {
      encrypted._phone_encrypted = this.encrypt(encrypted.phone);
      encrypted.phone = '***';
    }
    
    return encrypted;
  }

  /**
   * Decrypt sensitive user object fields
   */
  static decryptUserData(userData: any): any {
    const decrypted = { ...userData };
    
    if (userData._email_encrypted) {
      decrypted.email = this.decrypt(userData._email_encrypted);
      delete decrypted._email_encrypted;
    }
    
    if (userData._phone_encrypted) {
      decrypted.phone = this.decrypt(userData._phone_encrypted);
      delete decrypted._phone_encrypted;
    }
    
    return decrypted;
  }
}

export default EncryptionService;
