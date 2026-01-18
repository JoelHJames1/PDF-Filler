import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { User, IUser } from '../models/User';

const SALT_ROUNDS = 10;

export interface RegisterUserInput {
  email: string;
  username: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    username: string;
  };
  token: string;
}

export class AuthService {
  private jwtSecret: string;
  private jwtExpiresIn: SignOptions['expiresIn'];

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'default-secret-change-me';
    this.jwtExpiresIn = (process.env.JWT_EXPIRES_IN || '2h') as SignOptions['expiresIn'];
  }

  async registerUser(input: RegisterUserInput): Promise<AuthResult> {
    const { email, username, password } = input;

    // Check if user with email already exists
    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      throw new Error('Email already registered');
    }

    // Check if user with username already exists
    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      throw new Error('Username already taken');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Create user
    const user = new User({
      email: email.toLowerCase(),
      username,
      passwordHash,
    });

    await user.save();

    // Generate JWT token
    const token = this.generateToken(user);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
      },
      token,
    };
  }

  async loginUser(email: string, password: string): Promise<AuthResult> {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    const token = this.generateToken(user);

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
      },
      token,
    };
  }

  verifyToken(token: string): { userId: string } {
    const decoded = jwt.verify(token, this.jwtSecret) as { userId: string };
    return decoded;
  }

  private generateToken(user: IUser): string {
    return jwt.sign(
      { userId: user._id.toString() },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn }
    );
  }
}

export const authService = new AuthService();
