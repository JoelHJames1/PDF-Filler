import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

interface EnvConfig {
  nodeEnv: string;
  port: number;
  mongodbUri: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  uploadDir: string;
  maxFileSize: number;
}

function getEnvVariable(key: string, defaultValue?: string): string {
  const value = process.env[key] || defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getEnvNumber(key: string, defaultValue?: number): number {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue === undefined) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a valid number`);
  }
  return parsed;
}

function validateEnv(): EnvConfig {
  const nodeEnv = getEnvVariable('NODE_ENV', 'development');

  // In test environment, use defaults for optional vars
  const isTest = nodeEnv === 'test';

  return {
    nodeEnv,
    port: getEnvNumber('PORT', 3000),
    mongodbUri: getEnvVariable(
      'MONGODB_URI',
      isTest ? 'mongodb://localhost:27017/pdf-editor-test' : undefined
    ),
    jwtSecret: getEnvVariable('JWT_SECRET', isTest ? 'test-jwt-secret' : undefined),
    jwtExpiresIn: getEnvVariable('JWT_EXPIRES_IN', '2h'),
    uploadDir: getEnvVariable('UPLOAD_DIR', './uploads'),
    maxFileSize: getEnvNumber('MAX_FILE_SIZE', 52428800), // 50MB default
  };
}

export const env = validateEnv();
export default env;
