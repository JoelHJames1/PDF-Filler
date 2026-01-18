import mongoose, { Document, Schema } from 'mongoose';

/**
 * Interface representing a User document in MongoDB
 */
export interface IUser extends Document {
  email: string;
  passwordHash: string;
  createdAt: Date;
}

/**
 * Mongoose schema for User collection
 * Stores user account information for authentication
 */
const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false, // We manually manage createdAt
  }
);

/**
 * User model for MongoDB
 */
export const User = mongoose.model<IUser>('User', UserSchema);
