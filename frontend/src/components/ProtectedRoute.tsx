import { JSX, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isAuthenticated } from '../services/authStorage';

export interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
}

/**
 * ProtectedRoute component for route guarding
 * Redirects unauthenticated users to login page (or custom redirect path)
 * Preserves the original intended destination for redirect after login
 */
function ProtectedRoute({ children, redirectTo = '/login' }: ProtectedRouteProps): JSX.Element {
  const location = useLocation();

  if (!isAuthenticated()) {
    // Redirect to login, but save the current location they were trying to visit
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
