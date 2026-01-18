import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import LoginPage from './LoginPage';
import * as authApi from '../api/auth';

// Mock the auth API
vi.mock('../api/auth', () => ({
  login: vi.fn(),
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderLoginPage() {
  return render(
    <BrowserRouter>
      <LoginPage />
    </BrowserRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('Rendering', () => {
    it('renders the login form with all required fields', () => {
      renderLoginPage();

      expect(screen.getByRole('heading', { name: /pdf editor/i })).toBeInTheDocument();
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('renders a link to the registration page', () => {
      renderLoginPage();

      const signUpLink = screen.getByRole('link', { name: /sign up/i });
      expect(signUpLink).toBeInTheDocument();
      expect(signUpLink).toHaveAttribute('href', '/register');
    });
  });

  describe('Form Validation', () => {
    it('shows error when email is empty on submit', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    });

    it('shows error when email format is invalid', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'invalid-email');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    });

    it('shows error when password is empty on submit', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    });

    it('shows error when password is too short', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), '12345');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();
    });

    it('clears field error when user starts typing', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      // Submit to trigger validation error
      await user.click(screen.getByRole('button', { name: /sign in/i }));
      expect(screen.getByText(/email is required/i)).toBeInTheDocument();

      // Start typing to clear error
      await user.type(screen.getByLabelText(/email/i), 't');
      expect(screen.queryByText(/email is required/i)).not.toBeInTheDocument();
    });
  });

  describe('Form Submission', () => {
    it('calls login API with correct credentials on valid form submission', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      mockLogin.mockResolvedValueOnce({
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', username: 'testuser' },
      });

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        });
      });
    });

    it('stores token and user in localStorage on successful login', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      const mockResponse = {
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', username: 'testuser' },
      };
      mockLogin.mockResolvedValueOnce(mockResponse);

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(localStorage.getItem('token')).toBe('test-token');
        expect(localStorage.getItem('user')).toBe(JSON.stringify(mockResponse.user));
      });
    });

    it('navigates to dashboard on successful login', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      mockLogin.mockResolvedValueOnce({
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', username: 'testuser' },
      });

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('displays error message on login failure', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      mockLogin.mockRejectedValueOnce(new Error('Invalid credentials'));

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'wrongpassword');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
      });
    });

    it('disables form inputs during submission', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      let resolveLogin: (value: authApi.AuthResponse) => void;
      mockLogin.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveLogin = resolve;
        })
      );

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      // Check that inputs and button are disabled
      expect(screen.getByLabelText(/email/i)).toBeDisabled();
      expect(screen.getByLabelText(/password/i)).toBeDisabled();
      expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled();

      // Resolve the promise to clean up
      resolveLogin!({
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', username: 'testuser' },
      });
    });

    it('shows loading state during submission', async () => {
      const user = userEvent.setup();
      const mockLogin = vi.mocked(authApi.login);
      let resolveLogin: (value: authApi.AuthResponse) => void;
      mockLogin.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveLogin = resolve;
        })
      );

      renderLoginPage();

      await user.type(screen.getByLabelText(/email/i), 'test@example.com');
      await user.type(screen.getByLabelText(/password/i), 'password123');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(screen.getByRole('button', { name: /signing in/i })).toBeInTheDocument();

      // Resolve the promise to clean up
      resolveLogin!({
        token: 'test-token',
        user: { id: '1', email: 'test@example.com', username: 'testuser' },
      });
    });
  });

  describe('Accessibility', () => {
    it('has proper aria attributes for invalid fields', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.click(screen.getByRole('button', { name: /sign in/i }));

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      expect(emailInput).toHaveAttribute('aria-invalid', 'true');
      expect(emailInput).toHaveAttribute('aria-describedby', 'email-error');
      expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
      expect(passwordInput).toHaveAttribute('aria-describedby', 'password-error');
    });

    it('error messages have alert role', async () => {
      const user = userEvent.setup();
      renderLoginPage();

      await user.click(screen.getByRole('button', { name: /sign in/i }));

      const alerts = screen.getAllByRole('alert');
      expect(alerts.length).toBeGreaterThan(0);
    });
  });
});
