import { Compass, Disc3, LayoutDashboard, ListMusic, LogOut } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';
import Button from './ui/Button';
import { cx } from './ui/cx';

const LINKS = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/scopri', label: 'Scopri', Icon: Compass },
  { to: '/salvati', label: 'Salvati', Icon: ListMusic },
];

const linkClass = (isActive: boolean, layout: 'top' | 'bottom') =>
  cx(
    'flex items-center gap-2 rounded-full transition',
    layout === 'top' ? 'px-4 py-2 text-sm' : 'flex-1 flex-col gap-1 px-2 py-2 text-[11px]',
    isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink'
  );

const Navbar = () => {
  const { user, logout } = useSpotifyAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <span className="flex items-center gap-2 font-semibold tracking-tight text-ink">
            <Disc3 className="h-5 w-5 text-accent" aria-hidden />
            Music Discovery
          </span>

          <nav className="hidden gap-1 sm:flex">
            {LINKS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) => linkClass(isActive, 'top')}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {user?.avatar_url && (
              <img
                src={user.avatar_url}
                alt=""
                className="h-8 w-8 rounded-full object-cover ring-1 ring-line-strong"
              />
            )}
            <span className="hidden text-sm text-muted md:inline">{user?.display_name}</span>
            <Button
              onClick={handleLogout}
              aria-label="Esci"
              title="Esci"
              icon={<LogOut className="h-4 w-4" aria-hidden />}
            />
          </div>
        </div>
      </header>

      {/* Su mobile la navigazione vive in basso, a portata di pollice. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-bg/85 px-2 py-1.5 backdrop-blur-xl sm:hidden">
        {LINKS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => linkClass(isActive, 'bottom')}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
};

export default Navbar;
