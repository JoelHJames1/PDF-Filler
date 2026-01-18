import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { User, IUser } from '../models/User';

const SALT_ROUNDS = 10;

export interface LoginResult {
  token: string;
  user: {
    id: string;
    email: string;
    username: string;
  };
}

export interface RegisterResult extends LoginResult {}

export class AuthService {
  private jwtSecret: string;
  private jwtExpiresIn: string;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || 'default-secret-key';
    this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '2h';
  }

  async registerUser(email: string, username: string, password: string): Promise<RegisterResult> {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      if (existingUser.email === email) {
        throw new Error('Email already registered');
      }
      throw new Error('Username already taken');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = new User({
      email,
      username,
      passwordHash
    });

    await user.save();

    const token = this.generateToken(user);

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username
      }
    };
  }

  async loginUser(email: string, password: string): Promise<LoginResult> {
    const user = await User.findOne({ email });
    if (!user) {
      throw new Error('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new Error('Invalid credentials');
    }

    const token = this.generateToken(user);

    return {
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username
      }
    };
  }

  private generateToken(user: IUser): string {
    return jwt.sign(
      { userId: user._id.toString() },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn } as SignOptions
    );
  }

  verifyToken(token: string): { userId: string } {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as { userId: string };
      return decoded;
    } catch {
      throw new Error('Invalid token');
    }
  }
}

export const authService = new AuthService();
