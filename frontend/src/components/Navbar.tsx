import { NavLink, useNavigate } from 'react-router-dom';
import { useSpotifyAuth } from '../hooks/useSpotifyAuth';

const LINKS = [
  { to: '/', label: 'Dashboard' },
  { to: '/scopri', label: 'Scopri' },
  { to: '/salvati', label: 'Salvati' },
];

const Navbar = () => {
  const { user, logout } = useSpotifyAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="border-b border-zinc-800 bg-zinc-950">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <span className="text-lg font-bold text-white">Music Discovery</span>
        <nav className="flex gap-1">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `rounded-full px-3 py-1.5 text-sm transition ${
                  isActive ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {user?.avatar_url && (
            <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
          )}
          <span className="hidden text-sm text-zinc-300 sm:inline">{user?.display_name}</span>
          <button
            onClick={handleLogout}
            className="rounded-full border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            Esci
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
