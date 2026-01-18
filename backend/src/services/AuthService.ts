import bcrypt from 'bcrypt';

/**
 * Number of salt rounds for bcrypt hashing
 * Higher values are more secure but slower
 * 10-12 is a good balance for production
 */
const SALT_ROUNDS = 10;

/**
 * AuthService handles authentication operations including
 * password hashing and verification using bcrypt
 */
export class AuthService {
  private saltRounds: number;

  constructor(saltRounds: number = SALT_ROUNDS) {
    this.saltRounds = saltRounds;
  }

  /**
   * Hashes a plain text password using bcrypt
   * @param password - The plain text password to hash
   * @returns Promise resolving to the hashed password
   * @throws Error if password is empty or invalid
   */
  async hashPassword(password: string): Promise<string> {
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters long');
    }

    const hashedPassword = await bcrypt.hash(password, this.saltRounds);
    return hashedPassword;
  }

  /**
   * Compares a plain text password with a hashed password
   * @param password - The plain text password to verify
   * @param hashedPassword - The hashed password to compare against
   * @returns Promise resolving to true if passwords match, false otherwise
   * @throws Error if either parameter is invalid
   */
  async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    if (!hashedPassword || typeof hashedPassword !== 'string') {
      throw new Error('Hashed password must be a non-empty string');
    }

    const isMatch = await bcrypt.compare(password, hashedPassword);
    return isMatch;
  }
}

// Export singleton instance with default salt rounds
export const authService = new AuthService();
