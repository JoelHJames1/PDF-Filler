// Environment configuration
// This file provides a centralized way to access environment variables
// and makes testing easier by allowing mocking

interface EnvConfig {
  apiUrl: string;
}

// Default configuration
const defaultConfig: EnvConfig = {
  apiUrl: 'http://localhost:3000/api',
};

// Create config from environment - will be overwritten in test setup
let envConfig: EnvConfig = { ...defaultConfig };

// Function to initialize config from Vite environment
// This is called in main.tsx to set up the actual environment values
export function initializeEnvConfig(viteEnv?: { VITE_API_URL?: string }): void {
  envConfig = {
    apiUrl: viteEnv?.VITE_API_URL || defaultConfig.apiUrl,
  };
}

// Getter functions for environment values
export function getApiUrl(): string {
  return envConfig.apiUrl;
}

// For testing - allows setting config directly
export function setEnvConfig(config: Partial<EnvConfig>): void {
  envConfig = { ...defaultConfig, ...config };
}

// For testing - reset to defaults
export function resetEnvConfig(): void {
  envConfig = { ...defaultConfig };
}

export const env = {
  get apiUrl(): string {
    return envConfig.apiUrl;
  },
};
