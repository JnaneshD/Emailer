import { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  const { logout, role } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
    showToast('info', 'Signed out successfully.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      {/* Top nav */}
      <nav className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 font-semibold text-foreground hover:opacity-80 transition-opacity">
              <span className="text-2xl">🏅</span>
              <span className="hidden sm:block text-sm font-bold tracking-tight">Team Recognition Hub</span>
            </Link>

            {/* Nav links */}
            <div className="flex items-center gap-2">
              <NavLink to="/" active={location.pathname === '/'}>✉️ Send</NavLink>
              {role === 'admin' && (
                <NavLink to="/admin" active={location.pathname === '/admin'}>👑 Admin</NavLink>
              )}
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="text-sm text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg hover:bg-muted transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      {/* Page content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>
    </div>
  );
}

function NavLink({ to, active, children }: { to: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      to={to}
      className={`
        px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-200
        ${active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted'}
      `}
    >
      {children}
    </Link>
  );
}
