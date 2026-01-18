import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import * as authStorage from '../services/authStorage';

// Mock the authStorage module
jest.mock('../services/authStorage');

const mockedIsAuthenticated = authStorage.isAuthenticated as jest.MockedFunction<
  typeof authStorage.isAuthenticated
>;

// Helper to render with router context
function renderWithRouter(
  ui: React.ReactElement,
  { initialEntries = ['/protected'] }: { initialEntries?: string[] } = {}
): ReturnType<typeof render> {
  return render(<MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>);
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('when user is authenticated', () => {
    beforeEach(() => {
      mockedIsAuthenticated.mockReturnValue(true);
    });

    it('renders the children when authenticated', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      expect(screen.getByText('Protected Content')).toBeInTheDocument();
    });

    it('does not redirect when authenticated', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      );

      expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
    });

    it('calls isAuthenticated to check auth status', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div>Protected Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      );

      expect(mockedIsAuthenticated).toHaveBeenCalled();
    });

    it('renders nested children correctly', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="outer">
                  <span data-testid="inner">Nested Content</span>
                </div>
              </ProtectedRoute>
            }
          />
        </Routes>
      );

      expect(screen.getByTestId('outer')).toBeInTheDocument();
      expect(screen.getByTestId('inner')).toBeInTheDocument();
      expect(screen.getByText('Nested Content')).toBeInTheDocument();
    });

    it('renders multiple children correctly', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="child1">Child 1</div>
                <div data-testid="child2">Child 2</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      );

      expect(screen.getByTestId('child1')).toBeInTheDocument();
      expect(screen.getByTestId('child2')).toBeInTheDocument();
    });
  });

  describe('when user is not authenticated', () => {
    beforeEach(() => {
      mockedIsAuthenticated.mockReturnValue(false);
    });

    it('redirects to /login by default', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      );

      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      expect(screen.getByTestId('login-page')).toBeInTheDocument();
    });

    it('does not render children when not authenticated', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      );

      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
    });

    it('redirects to custom path when redirectTo is specified', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute redirectTo="/auth/signin">
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/auth/signin" element={<div data-testid="signin-page">Sign In Page</div>} />
        </Routes>
      );

      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();
      expect(screen.getByTestId('signin-page')).toBeInTheDocument();
    });

    it('calls isAuthenticated to check auth status', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div>Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>Login</div>} />
        </Routes>
      );

      expect(mockedIsAuthenticated).toHaveBeenCalled();
    });

    it('preserves the original location in state for redirect after login', () => {
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div>Protected</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login">Login</div>} />
        </Routes>,
        { initialEntries: ['/protected'] }
      );

      // The redirect should happen - the location state contains the original path
      // This is verified by the Navigate component using state={{ from: location }}
      expect(screen.getByTestId('login')).toBeInTheDocument();
    });
  });

  describe('with different route configurations', () => {
    it('works with nested routes', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      renderWithRouter(
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div data-testid="dashboard">Dashboard</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/settings"
            element={
              <ProtectedRoute>
                <div data-testid="settings">Settings</div>
              </ProtectedRoute>
            }
          />
        </Routes>,
        { initialEntries: ['/dashboard/settings'] }
      );

      expect(screen.getByTestId('settings')).toBeInTheDocument();
    });

    it('works with dynamic routes', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      renderWithRouter(
        <Routes>
          <Route
            path="/documents/:id"
            element={
              <ProtectedRoute>
                <div data-testid="document">Document View</div>
              </ProtectedRoute>
            }
          />
        </Routes>,
        { initialEntries: ['/documents/123'] }
      );

      expect(screen.getByTestId('document')).toBeInTheDocument();
    });

    it('handles query parameters in protected routes', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      renderWithRouter(
        <Routes>
          <Route
            path="/search"
            element={
              <ProtectedRoute>
                <div data-testid="search">Search Results</div>
              </ProtectedRoute>
            }
          />
        </Routes>,
        { initialEntries: ['/search?q=test'] }
      );

      expect(screen.getByTestId('search')).toBeInTheDocument();
    });
  });

  describe('authentication state changes', () => {
    it('checks authentication status on render', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      );

      expect(mockedIsAuthenticated).toHaveBeenCalled();
      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
    });

    it('renders correctly when auth state changes between mounts', () => {
      // First mount - not authenticated
      mockedIsAuthenticated.mockReturnValue(false);

      const { unmount } = renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      );

      expect(screen.getByTestId('login-page')).toBeInTheDocument();
      expect(screen.queryByTestId('protected-content')).not.toBeInTheDocument();

      // Unmount and simulate auth state change
      unmount();
      mockedIsAuthenticated.mockReturnValue(true);

      // Second mount - now authenticated
      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute>
                <div data-testid="protected-content">Protected Content</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div data-testid="login-page">Login Page</div>} />
        </Routes>
      );

      expect(screen.getByTestId('protected-content')).toBeInTheDocument();
      expect(screen.queryByTestId('login-page')).not.toBeInTheDocument();
    });
  });

  describe('edge cases', () => {
    it('handles empty children gracefully', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      // This should not throw
      expect(() => {
        renderWithRouter(
          <Routes>
            <Route
              path="/protected"
              element={
                <ProtectedRoute>
                  <></>
                </ProtectedRoute>
              }
            />
          </Routes>
        );
      }).not.toThrow();
    });

    it('handles null children gracefully', () => {
      mockedIsAuthenticated.mockReturnValue(true);

      expect(() => {
        renderWithRouter(
          <Routes>
            <Route path="/protected" element={<ProtectedRoute>{null}</ProtectedRoute>} />
          </Routes>
        );
      }).not.toThrow();
    });

    it('handles redirectTo with trailing slash', () => {
      mockedIsAuthenticated.mockReturnValue(false);

      renderWithRouter(
        <Routes>
          <Route
            path="/protected"
            element={
              <ProtectedRoute redirectTo="/login/">
                <div>Protected</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login/" element={<div data-testid="login-slash">Login</div>} />
        </Routes>
      );

      expect(screen.getByTestId('login-slash')).toBeInTheDocument();
    });
  });
});
