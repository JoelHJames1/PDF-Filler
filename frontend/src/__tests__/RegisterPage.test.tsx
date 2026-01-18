import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterPage from '../pages/RegisterPage';
import * as authApi from '../api/auth';

// Mock the auth API
jest.mock('../api/auth');

const mockedRegisterUser = authApi.registerUser as jest.MockedFunction<typeof authApi.registerUser>;

describe('RegisterPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders the register form with all elements', () => {
      render(<RegisterPage />);

      expect(screen.getByRole('heading', { name: /register/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /register/i })).toBeInTheDocument();
    });

    it('renders email input with correct attributes', () => {
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toHaveAttribute('name', 'email');
      expect(emailInput).toHaveAttribute('placeholder', 'Enter your email');
      expect(emailInput).toHaveAttribute('autocomplete', 'email');
    });

    it('renders password input with correct attributes', () => {
      render(<RegisterPage />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toHaveAttribute('name', 'password');
      expect(passwordInput).toHaveAttribute('placeholder', 'Enter your password');
      expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');
    });

    it('renders confirm password input with correct attributes', () => {
      render(<RegisterPage />);

      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      expect(confirmPasswordInput).toHaveAttribute('type', 'password');
      expect(confirmPasswordInput).toHaveAttribute('name', 'confirmPassword');
      expect(confirmPasswordInput).toHaveAttribute('placeholder', 'Confirm your password');
      expect(confirmPasswordInput).toHaveAttribute('autocomplete', 'new-password');
    });

    it('does not show error message initially', () => {
      render(<RegisterPage />);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('form input handling', () => {
    it('updates email input value when typing', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      await user.type(emailInput, 'test@example.com');

      expect(emailInput).toHaveValue('test@example.com');
    });

    it('updates password input value when typing', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      await user.type(passwordInput, 'password123');

      expect(passwordInput).toHaveValue('password123');
    });

    it('updates confirm password input value when typing', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      await user.type(confirmPasswordInput, 'password123');

      expect(confirmPasswordInput).toHaveValue('password123');
    });
  });

  describe('form validation', () => {
    it('shows error when submitting with empty email', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });

    it('shows error when submitting with whitespace-only email', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, '   ');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Email is required');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });

    it('shows error when submitting with empty password', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      await user.type(emailInput, 'test@example.com');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Password is required');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });

    it('shows error when password is less than 8 characters', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'short');
      await user.type(confirmPasswordInput, 'short');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Password must be at least 8 characters');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });

    it('shows error when confirm password is empty', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Please confirm your password');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });

    it('shows error when passwords do not match', async () => {
      const user = userEvent.setup();
      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'differentpassword');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match');
      expect(mockedRegisterUser).not.toHaveBeenCalled();
    });
  });

  describe('form submission', () => {
    it('calls registerUser with correct credentials on valid submission', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      };
      mockedRegisterUser.mockResolvedValueOnce(mockResponse);

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockedRegisterUser).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        });
      });
    });

    it('trims email before sending to API', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      };
      mockedRegisterUser.mockResolvedValueOnce(mockResponse);

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, '  test@example.com  ');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockedRegisterUser).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
        });
      });
    });

    it('calls onRegisterSuccess callback on successful registration', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      };
      mockedRegisterUser.mockResolvedValueOnce(mockResponse);
      const onRegisterSuccess = jest.fn();

      render(<RegisterPage onRegisterSuccess={onRegisterSuccess} />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(onRegisterSuccess).toHaveBeenCalledWith(mockResponse);
      });
    });

    it('shows error message on registration failure', async () => {
      const user = userEvent.setup();
      mockedRegisterUser.mockRejectedValueOnce(new Error('Email already registered'));

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'existing@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Email already registered');
      });
    });

    it('shows generic error message for non-Error exceptions', async () => {
      const user = userEvent.setup();
      mockedRegisterUser.mockRejectedValueOnce('Some string error');

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('An unexpected error occurred');
      });
    });
  });

  describe('loading state', () => {
    it('shows loading state while registering', async () => {
      const user = userEvent.setup();
      // Create a promise that we can control
      let resolveRegister: (value: authApi.RegisterResponse) => void;
      const registerPromise = new Promise<authApi.RegisterResponse>((resolve) => {
        resolveRegister = resolve;
      });
      mockedRegisterUser.mockReturnValueOnce(registerPromise);

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      // Button should show loading state
      expect(screen.getByRole('button', { name: /registering/i })).toBeInTheDocument();

      // Inputs should be disabled
      expect(emailInput).toBeDisabled();
      expect(passwordInput).toBeDisabled();
      expect(confirmPasswordInput).toBeDisabled();

      // Resolve the promise to complete the test
      resolveRegister!({
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^register$/i })).toBeInTheDocument();
      });
    });

    it('disables submit button while loading', async () => {
      const user = userEvent.setup();
      let resolveRegister: (value: authApi.RegisterResponse) => void;
      const registerPromise = new Promise<authApi.RegisterResponse>((resolve) => {
        resolveRegister = resolve;
      });
      mockedRegisterUser.mockReturnValueOnce(registerPromise);

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      expect(screen.getByRole('button', { name: /registering/i })).toBeDisabled();

      resolveRegister!({
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      });

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /^register$/i })).not.toBeDisabled();
      });
    });

    it('re-enables form after failed registration', async () => {
      const user = userEvent.setup();
      mockedRegisterUser.mockRejectedValueOnce(new Error('Email already registered'));

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'existing@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Form should be re-enabled
      expect(emailInput).not.toBeDisabled();
      expect(passwordInput).not.toBeDisabled();
      expect(confirmPasswordInput).not.toBeDisabled();
      expect(screen.getByRole('button', { name: /^register$/i })).not.toBeDisabled();
    });
  });

  describe('error clearing', () => {
    it('clears previous error on new submission attempt', async () => {
      const user = userEvent.setup();
      mockedRegisterUser.mockRejectedValueOnce(new Error('First error'));

      render(<RegisterPage />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      // First submission - will fail
      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123');

      const submitButton = screen.getByRole('button', { name: /register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('First error');
      });

      // Setup second attempt
      const mockResponse = {
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      };
      mockedRegisterUser.mockResolvedValueOnce(mockResponse);

      // Second submission - should clear error during processing
      await user.click(submitButton);

      // The error should be cleared when we submit
      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });
    });
  });

  describe('form submission via Enter key', () => {
    it('submits form when pressing Enter in confirm password field', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        user: { id: '123', email: 'test@example.com', createdAt: '2026-01-18T00:00:00Z' },
        token: 'jwt-token',
      };
      mockedRegisterUser.mockResolvedValueOnce(mockResponse);
      const onRegisterSuccess = jest.fn();

      render(<RegisterPage onRegisterSuccess={onRegisterSuccess} />);

      const emailInput = screen.getByLabelText(/^email$/i);
      const passwordInput = screen.getByLabelText(/^password$/i);
      const confirmPasswordInput = screen.getByLabelText(/confirm password/i);

      await user.type(emailInput, 'test@example.com');
      await user.type(passwordInput, 'password123');
      await user.type(confirmPasswordInput, 'password123{enter}');

      await waitFor(() => {
        expect(onRegisterSuccess).toHaveBeenCalledWith(mockResponse);
      });
    });
  });
});
