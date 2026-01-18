// Auth Storage Service
// Handles JWT token and user data persistence in localStorage

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export interface StoredUser {
  id: string;
  email: string;
}

/**
 * Stores the JWT token in localStorage
 * @param token - The JWT token to store
 */
export function storeToken(token: string): void {
  if (!token || typeof token !== 'string') {
    throw new Error('Invalid token');
  }
  localStorage.setItem(TOKEN_KEY, token);
}

/**
 * Retrieves the JWT token from localStorage
 * @returns The stored token or null if not found
 */
export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Removes the JWT token from localStorage
 */
export function removeToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Checks if a token exists in localStorage
 * @returns true if token exists, false otherwise
 */
export function hasToken(): boolean {
  return localStorage.getItem(TOKEN_KEY) !== null;
}

/**
 * Stores user data in localStorage
 * @param user - The user data to store
 */
export function storeUser(user: StoredUser): void {
  if (!user || typeof user !== 'object') {
    throw new Error('Invalid user data');
  }
  if (!user.id || typeof user.id !== 'string') {
    throw new Error('Invalid user id');
  }
  if (!user.email || typeof user.email !== 'string') {
    throw new Error('Invalid user email');
  }
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/**
 * Retrieves user data from localStorage
 * @returns The stored user or null if not found/invalid
 */
export function getUser(): StoredUser | null {
  const userData = localStorage.getItem(USER_KEY);
  if (!userData) {
    return null;
  }
  try {
    const parsed = JSON.parse(userData) as StoredUser;
    if (parsed && typeof parsed.id === 'string' && typeof parsed.email === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Removes user data from localStorage
 */
export function removeUser(): void {
  localStorage.removeItem(USER_KEY);
}

/**
 * Stores both token and user data (typically after login/register)
 * @param token - The JWT token
 * @param user - The user data
 */
export function storeAuthData(token: string, user: StoredUser): void {
  storeToken(token);
  storeUser(user);
}

/**
 * Clears all auth data (logout)
 */
export function clearAuthData(): void {
  removeToken();
  removeUser();
}

/**
 * Checks if user is authenticated (has valid token and user data)
 * @returns true if authenticated, false otherwise
 */
export function isAuthenticated(): boolean {
  return hasToken() && getUser() !== null;
}
