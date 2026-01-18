import mongoose, { Document as MongooseDocument, Schema, Types } from 'mongoose';

/**
 * Interface representing a document version
 */
export interface IDocumentVersion {
  version: number;
  fileName: string;
  filePath: string;
  size: number;
  timestamp: Date;
  changes?: string;
}

/**
 * Interface representing a Document record in MongoDB
 * Represents a PDF document that a user has uploaded or processed
 */
export interface IDocument extends MongooseDocument {
  ownerId: Types.ObjectId;
  fileName: string;
  originalName: string;
  filePath: string;
  size: number;
  mimeType: string;
  pagesCount?: number;
  uploadedAt: Date;
  versions: IDocumentVersion[];
}

/**
 * Mongoose schema for document versions subdocument
 */
const DocumentVersionSchema = new Schema<IDocumentVersion>(
  {
    version: {
      type: Number,
      required: [true, 'Version number is required'],
      min: [1, 'Version must be at least 1'],
    },
    fileName: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
    },
    filePath: {
      type: String,
      required: [true, 'File path is required'],
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [0, 'File size cannot be negative'],
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    changes: {
      type: String,
      trim: true,
    },
  },
  {
    _id: false, // Subdocuments don't need _id
  }
);

/**
 * Mongoose schema for Document collection
 * Stores PDF document metadata and references to stored files
 */
const DocumentSchema = new Schema<IDocument>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      index: true, // Index for quick user document queries
    },
    fileName: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
    },
    originalName: {
      type: String,
      required: [true, 'Original file name is required'],
      trim: true,
    },
    filePath: {
      type: String,
      required: [true, 'File path is required'],
    },
    size: {
      type: Number,
      required: [true, 'File size is required'],
      min: [0, 'File size cannot be negative'],
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required'],
      enum: {
        values: ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp'],
        message: 'Invalid MIME type: {VALUE}',
      },
    },
    pagesCount: {
      type: Number,
      min: [0, 'Pages count cannot be negative'],
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    versions: {
      type: [DocumentVersionSchema],
      default: [],
    },
  },
  {
    timestamps: false, // We manually manage uploadedAt
  }
);

/**
 * Compound index for efficient queries by owner and upload date
 */
DocumentSchema.index({ ownerId: 1, uploadedAt: -1 });

/**
 * Document model for MongoDB
 */
export const DocumentModel = mongoose.model<IDocument>('Document', DocumentSchema);
