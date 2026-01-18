import {
  storeToken,
  getToken,
  removeToken,
  hasToken,
  storeUser,
  getUser,
  removeUser,
  storeAuthData,
  clearAuthData,
  isAuthenticated,
  StoredUser,
} from '../services/authStorage';

describe('authStorage', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();
  });

  describe('storeToken', () => {
    it('should store a token in localStorage', () => {
      storeToken('test-jwt-token');
      expect(localStorage.getItem('auth_token')).toBe('test-jwt-token');
    });

    it('should overwrite existing token', () => {
      storeToken('first-token');
      storeToken('second-token');
      expect(localStorage.getItem('auth_token')).toBe('second-token');
    });

    it('should throw error for empty string token', () => {
      expect(() => storeToken('')).toThrow('Invalid token');
    });

    it('should throw error for null token', () => {
      expect(() => storeToken(null as unknown as string)).toThrow('Invalid token');
    });

    it('should throw error for undefined token', () => {
      expect(() => storeToken(undefined as unknown as string)).toThrow('Invalid token');
    });

    it('should throw error for non-string token', () => {
      expect(() => storeToken(123 as unknown as string)).toThrow('Invalid token');
    });
  });

  describe('getToken', () => {
    it('should return stored token', () => {
      localStorage.setItem('auth_token', 'stored-token');
      expect(getToken()).toBe('stored-token');
    });

    it('should return null if no token exists', () => {
      expect(getToken()).toBeNull();
    });
  });

  describe('removeToken', () => {
    it('should remove token from localStorage', () => {
      localStorage.setItem('auth_token', 'token-to-remove');
      removeToken();
      expect(localStorage.getItem('auth_token')).toBeNull();
    });

    it('should not throw if token does not exist', () => {
      expect(() => removeToken()).not.toThrow();
    });
  });

  describe('hasToken', () => {
    it('should return true if token exists', () => {
      localStorage.setItem('auth_token', 'some-token');
      expect(hasToken()).toBe(true);
    });

    it('should return false if token does not exist', () => {
      expect(hasToken()).toBe(false);
    });
  });

  describe('storeUser', () => {
    const validUser: StoredUser = { id: 'user-123', email: 'test@example.com' };

    it('should store user data in localStorage', () => {
      storeUser(validUser);
      const stored = localStorage.getItem('auth_user');
      expect(stored).toBe(JSON.stringify(validUser));
    });

    it('should overwrite existing user data', () => {
      const firstUser: StoredUser = { id: 'user-1', email: 'first@example.com' };
      const secondUser: StoredUser = { id: 'user-2', email: 'second@example.com' };
      storeUser(firstUser);
      storeUser(secondUser);
      expect(JSON.parse(localStorage.getItem('auth_user')!)).toEqual(secondUser);
    });

    it('should throw error for null user', () => {
      expect(() => storeUser(null as unknown as StoredUser)).toThrow('Invalid user data');
    });

    it('should throw error for undefined user', () => {
      expect(() => storeUser(undefined as unknown as StoredUser)).toThrow('Invalid user data');
    });

    it('should throw error for non-object user', () => {
      expect(() => storeUser('string' as unknown as StoredUser)).toThrow('Invalid user data');
    });

    it('should throw error for missing id', () => {
      expect(() => storeUser({ email: 'test@example.com' } as StoredUser)).toThrow(
        'Invalid user id'
      );
    });

    it('should throw error for empty id', () => {
      expect(() => storeUser({ id: '', email: 'test@example.com' })).toThrow('Invalid user id');
    });

    it('should throw error for non-string id', () => {
      expect(() => storeUser({ id: 123 as unknown as string, email: 'test@example.com' })).toThrow(
        'Invalid user id'
      );
    });

    it('should throw error for missing email', () => {
      expect(() => storeUser({ id: 'user-123' } as StoredUser)).toThrow('Invalid user email');
    });

    it('should throw error for empty email', () => {
      expect(() => storeUser({ id: 'user-123', email: '' })).toThrow('Invalid user email');
    });

    it('should throw error for non-string email', () => {
      expect(() => storeUser({ id: 'user-123', email: 123 as unknown as string })).toThrow(
        'Invalid user email'
      );
    });
  });

  describe('getUser', () => {
    it('should return stored user data', () => {
      const user: StoredUser = { id: 'user-123', email: 'test@example.com' };
      localStorage.setItem('auth_user', JSON.stringify(user));
      expect(getUser()).toEqual(user);
    });

    it('should return null if no user exists', () => {
      expect(getUser()).toBeNull();
    });

    it('should return null for invalid JSON', () => {
      localStorage.setItem('auth_user', 'not-valid-json');
      expect(getUser()).toBeNull();
    });

    it('should return null for user missing id', () => {
      localStorage.setItem('auth_user', JSON.stringify({ email: 'test@example.com' }));
      expect(getUser()).toBeNull();
    });

    it('should return null for user missing email', () => {
      localStorage.setItem('auth_user', JSON.stringify({ id: 'user-123' }));
      expect(getUser()).toBeNull();
    });

    it('should return null for user with non-string id', () => {
      localStorage.setItem('auth_user', JSON.stringify({ id: 123, email: 'test@example.com' }));
      expect(getUser()).toBeNull();
    });

    it('should return null for user with non-string email', () => {
      localStorage.setItem('auth_user', JSON.stringify({ id: 'user-123', email: 123 }));
      expect(getUser()).toBeNull();
    });
  });

  describe('removeUser', () => {
    it('should remove user from localStorage', () => {
      localStorage.setItem('auth_user', JSON.stringify({ id: 'user-123', email: 'test@test.com' }));
      removeUser();
      expect(localStorage.getItem('auth_user')).toBeNull();
    });

    it('should not throw if user does not exist', () => {
      expect(() => removeUser()).not.toThrow();
    });
  });

  describe('storeAuthData', () => {
    const validUser: StoredUser = { id: 'user-123', email: 'test@example.com' };
    const validToken = 'jwt-token-123';

    it('should store both token and user', () => {
      storeAuthData(validToken, validUser);
      expect(localStorage.getItem('auth_token')).toBe(validToken);
      expect(JSON.parse(localStorage.getItem('auth_user')!)).toEqual(validUser);
    });

    it('should throw for invalid token', () => {
      expect(() => storeAuthData('', validUser)).toThrow('Invalid token');
    });

    it('should throw for invalid user', () => {
      expect(() => storeAuthData(validToken, null as unknown as StoredUser)).toThrow(
        'Invalid user data'
      );
    });
  });

  describe('clearAuthData', () => {
    it('should clear both token and user', () => {
      localStorage.setItem('auth_token', 'some-token');
      localStorage.setItem('auth_user', JSON.stringify({ id: 'user-123', email: 'test@test.com' }));
      clearAuthData();
      expect(localStorage.getItem('auth_token')).toBeNull();
      expect(localStorage.getItem('auth_user')).toBeNull();
    });

    it('should not throw if no data exists', () => {
      expect(() => clearAuthData()).not.toThrow();
    });
  });

  describe('isAuthenticated', () => {
    it('should return true when token and valid user exist', () => {
      localStorage.setItem('auth_token', 'valid-token');
      localStorage.setItem(
        'auth_user',
        JSON.stringify({ id: 'user-123', email: 'test@example.com' })
      );
      expect(isAuthenticated()).toBe(true);
    });

    it('should return false when no token exists', () => {
      localStorage.setItem(
        'auth_user',
        JSON.stringify({ id: 'user-123', email: 'test@example.com' })
      );
      expect(isAuthenticated()).toBe(false);
    });

    it('should return false when no user exists', () => {
      localStorage.setItem('auth_token', 'valid-token');
      expect(isAuthenticated()).toBe(false);
    });

    it('should return false when user data is invalid', () => {
      localStorage.setItem('auth_token', 'valid-token');
      localStorage.setItem('auth_user', 'invalid-json');
      expect(isAuthenticated()).toBe(false);
    });

    it('should return false when nothing is stored', () => {
      expect(isAuthenticated()).toBe(false);
    });
  });
});
