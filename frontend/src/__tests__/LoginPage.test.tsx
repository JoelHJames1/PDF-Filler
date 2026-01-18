import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginPage from '../pages/LoginPage';
import * as authApi from '../api/auth';

// Mock the auth API
jest.mock('../api/auth');

const mockedLoginUser = authApi.loginUser as jest.MockedFunction<typeof authApi.loginUser>;

describe('LoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders the login form with all elements', () => {
      render(<LoginPage />);

      expect(screen.getByRole('heading', { name: /login/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
    });

    it('renders email input with correct attributes', () => {
      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toHaveAttribute('name', 'email');
      expect(emailInput).toHaveAttribute('placeholder', 'Enter your email');
      expect(emailInput).toHaveAttribute('autocomplete', 'email');
    });

    it('renders password input with correct attributes', () => {
      render(<LoginPage />);

      const passwordInput = screen.getByLabelText(/password/i);
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('name', 'password');
      expect(passwordInput).toHaveAttribute('placeholder', 'Enter your password');
      expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
    });

    it('does not show error message initially', () => {
      render(<LoginPage />);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('form input handling', () => {
    it('updates email input value when typing', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      await user.type(emailInput, 'test@example.com');

      expect(emailInput).toHaveValue('test@example.com');
    });

    it('updates password input value when typing', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const passwordInput = screen.getByLabelText(/password/i);
      await user.type(passwordInput, 'password123');

      expect(passwordInput).toHaveValue('password123');
    });
  });

  describe('form validation', () => {
    it('shows error when submitting with empty email', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const passwordInput = screen.getByLabelText(/password/i);
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
      expect(mockedLoginUser).not.toHaveBeenCalled();
    });

    it('shows error when submitting with whitespace-only email', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, '   ');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
      expect(mockedLoginUser).not.toHaveBeenCalled();
    });

    it('shows error when submitting with empty password', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      await user.type(emailInput, 'test@example.com');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Password is required');
      expect(mockedLoginUser).not.toHaveBeenCalled();
    });
  });

  describe('form submission', () => {
    it('calls loginUser with correct credentials on valid submission', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      };
      mockedLoginUser.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockedLoginUser).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        });
      });
    });

    it('trims email before sending to API', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      };
      mockedLoginUser.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, '  test@example.com  ');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockedLoginUser).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        });
      });
    });

    it('calls onLoginSuccess callback on successful login', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      };
      mockedLoginUser.mockResolvedValueOnce(mockResponse);
      const onLoginSuccess = jest.fn();

      render(<LoginPage onLoginSuccess={onLoginSuccess} />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(onLoginSuccess).toHaveBeenCalledWith(mockResponse);
      });
    });

    it('shows error message on login failure', async () => {
      const user = userEvent.setup();
      mockedLoginUser.mockRejectedValueOnce(new Error('Invalid email or password'));

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'wrongpassword');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
      });
    });

    it('shows generic error message for non-Error exceptions', async () => {
      const user = userEvent.setup();
      mockedLoginUser.mockRejectedValueOnce('Some string error');

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('An unexpected error occurred');
      });
    });
  });

  describe('loading state', () => {
    it('shows loading state while logging in', async () => {
      const user = userEvent.setup();
      // Create a promise that we can control
      let resolveLogin: (value: authApi.LoginResponse) => void;
      const loginPromise = new Promise<authApi.LoginResponse>((resolve) => {
        resolveLogin = resolve;
      });
      mockedLoginUser.mockReturnValueOnce(loginPromise);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      // Button should show loading state
      expect(screen.getByRole('button', { name: /logging in/i })).toBeInTheDocument();

      // Inputs should be disabled
      expect(emailInput).toBeDisabled();
      expect(passwordInput).toBeDisabled();

      // Resolve the promise to complete the test
      resolveLogin!({
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^login$/i })).toBeInTheDocument();
      });
    });

    it('disables submit button while loading', async () => {
      const user = userEvent.setup();
      let resolveLogin: (value: authApi.LoginResponse) => void;
      const loginPromise = new Promise<authApi.LoginResponse>((resolve) => {
        resolveLogin = resolve;
      });
      mockedLoginUser.mockReturnValueOnce(loginPromise);

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      expect(screen.getByRole('button', { name: /logging in/i })).toBeDisabled();

      resolveLogin!({
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^login$/i })).not.toBeDisabled();
      });
    });

    it('re-enables form after failed login', async () => {
      const user = userEvent.setup();
      mockedLoginUser.mockRejectedValueOnce(new Error('Invalid credentials'));

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'wrongpassword');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Form should be re-enabled
      expect(emailInput).not.toBeDisabled();
      expect(passwordInput).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /^login$/i })).not.toBeDisabled();
    });
  });

  describe('error clearing', () => {
    it('clears previous error on new submission attempt', async () => {
      const user = userEvent.setup();
      mockedLoginUser.mockRejectedValueOnce(new Error('First error'));

      render(<LoginPage />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      // First submission - will fail
      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'wrongpassword');

      const submitButton = screen.getByRole('button', { name: /login/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('First error');
      });

      // Setup second attempt
      const mockResponse = {
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      };
      mockedLoginUser.mockResolvedValueOnce(mockResponse);

      // Clear and retype password
      await user.clear(passwordInput);
      await user.type(passwordInput, 'correctpassword');

      // Second submission - should clear error during processing
      await user.click(submitButton);

      // The error should be cleared when we submit
      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });
  });

  describe('form submission via Enter key', () => {
    it('submits form when pressing Enter in password field', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com' },
        token: 'jwt-token',
      };
      mockedLoginUser.mockResolvedValueOnce(mockResponse);
      const onLoginSuccess = jest.fn();

      render(<LoginPage onLoginSuccess={onLoginSuccess} />);

      const emailInput = screen.getByLabelText(/email/i);
      const passwordInput = screen.getByLabelText(/password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123{enter}');

      await waitFor(() => {
        expect(onLoginSuccess).toHaveBeenCalledWith(mockResponse);
      });
    });
  });
});
