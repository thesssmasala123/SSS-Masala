import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/store';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="container section" aria-live="polite">
        <p style={{ color: 'var(--color-text-muted)' }}>Checking account session...</p>
      </div>
    );
  }

  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="container section">
        <EmptyState
          icon={<ShieldAlert size={28} />}
          title="Staff or Owner Role Required"
          description={`Signed in as ${user.fullName} (${user.role}). Only verified Shop Staff or Owner accounts can access this management console.`}
          actions={
            <>
              <Button to="/account">Go to My Account</Button>
              <Button to="/" variant="secondary">
                Back to Storefront
              </Button>
            </>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}
