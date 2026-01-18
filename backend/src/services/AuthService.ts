import bcrypt from 'bcrypt';
import { User } from '../models/User';
import { issueToken } from '../middleware/auth';

/**
 * Number of salt rounds for bcrypt hashing
 * Higher values are more secure but slower
 * 10-12 is a good balance for production
 */
const SALT_ROUNDS = 10;

/**
 * Result of a successful registration
 */
export interface RegisterResult {
  user: {
    id: string;
    email: string;
    createdAt: Date;
  };
  token: string;
}

/**
 * Result of a successful login
 */
export interface LoginResult {
  user: {
    id: string;
    email: string;
  };
  token: string;
}

/**
 * User data returned from getUserById
 */
export interface UserData {
  id: string;
  email: string;
  createdAt: Date;
}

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

  /**
   * Registers a new user with email and password
   * @param email - The user's email address
   * @param password - The user's plain text password (min 8 chars)
   * @returns Promise resolving to RegisterResult with user info and JWT token
   * @throws Error if email is invalid, password is too short, or email already exists
   */
  async registerUser(email: string, password: string): Promise<RegisterResult> {
    if (!email || typeof email !== 'string') {
      throw new Error('Email must be a non-empty string');
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new Error('Please provide a valid email address');
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      throw new Error('Email already registered');
    }

    // Hash the password
    const passwordHash = await this.hashPassword(password);

    // Create the user
    const user = new User({
      email: normalizedEmail,
      passwordHash,
    });

    await user.save();

    // Issue JWT token
    const token = issueToken(user._id.toString(), user.email);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  /**
   * Authenticates a user with email and password
   * @param email - The user's email address
   * @param password - The user's plain text password
   * @returns Promise resolving to LoginResult with user info and JWT token
   * @throws Error if credentials are invalid
   */
  async loginUser(email: string, password: string): Promise<LoginResult> {
    if (!email || typeof email !== 'string') {
      throw new Error('Email must be a non-empty string');
    }

    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find user by email
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Verify password
    const isValidPassword = await this.verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      throw new Error('Invalid email or password');
    }

    // Issue JWT token
    const token = issueToken(user._id.toString(), user.email);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
      },
      token,
    };
  }

  /**
   * Retrieves a user by their ID
   * @param userId - The user's unique identifier
   * @returns Promise resolving to UserData or null if not found
   * @throws Error if userId is invalid
   */
  async getUserById(userId: string): Promise<UserData | null> {
    if (!userId || typeof userId !== 'string') {
      throw new Error('User ID must be a non-empty string');
    }

    const user = await User.findById(userId);
    if (!user) {
      return null;
    }

    return {
      id: user._id.toString(),
      email: user.email,
      createdAt: user.createdAt,
    };
  }
}

// Export singleton instance with default salt rounds
export const authService = new AuthService();
