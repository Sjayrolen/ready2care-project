import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Home', icon: '⌂', mobile: true },
  { to: '/care-plan', label: 'Care', icon: '♡', mobile: true },
  { to: '/resources', label: 'Resources', icon: '📖', mobile: true },
  { to: '/payments', label: 'Payments', premium: true, icon: '💳', mobile: false },
  { to: '/meals', label: 'Meals', premium: true, icon: '🍽', mobile: false },
  { to: '/local', label: 'Local', icon: '📍', mobile: false },
  { to: '/support', label: 'Support', icon: '🤝', mobile: true },
  { to: '/legal', label: 'Legal', premium: true, icon: '⚖', mobile: false },
  { to: '/after-beyond', label: 'After & Beyond', icon: '🌿', mobile: true },
  { to: '/settings', label: 'Settings', icon: '⚙', mobile: false },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isPremium = user?.subscription_status === 'premium';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#FAF5F7' }}>
      {/* Sidebar — desktop */}
      <aside
        className="hidden md:flex flex-col w-60 flex-shrink-0 h-full overflow-y-auto"
        style={{ background: '#5C3D5E' }}
      >
        {/* Brand */}
        <div className="px-6 py-6 border-b border-white/10">
          <div className="font-heading font-semibold text-lg text-white leading-tight" style={{ fontFamily: 'Fraunces, Georgia, serif', letterSpacing: '-0.02em' }}>
            Ready2Care
          </div>
          <p className="text-xs mt-1" style={{ color: 'rgba(232,160,176,0.8)', fontFamily: 'Inter, system-ui, sans-serif' }}>
            {isPremium ? '✦ Premium' : 'Free Plan'}
          </p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  isActive
                    ? 'font-semibold'
                    : 'opacity-70 hover:opacity-100 hover:bg-white/10'
                }`
              }
              style={({ isActive }) => ({
                background: isActive ? 'rgba(232,160,176,0.18)' : undefined,
                color: isActive ? '#E8A0B0' : '#ffffff',
                fontFamily: 'Inter, system-ui, sans-serif',
              })}
            >
              <span className="w-5 text-center text-base">{item.icon}</span>
              <span>{item.label}</span>
              {item.premium && !isPremium && (
                <span className="ml-auto text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ background: 'rgba(232,160,176,0.25)', color: '#E8A0B0' }}>
                  Pro
                </span>
              )}
            </NavLink>
          ))}
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${isActive ? 'font-semibold' : 'opacity-70 hover:opacity-100 hover:bg-white/10'}`
              }
              style={({ isActive }) => ({ background: isActive ? 'rgba(232,160,176,0.18)' : undefined, color: isActive ? '#E8A0B0' : '#ffffff', fontFamily: 'Inter, system-ui, sans-serif' })}
            >
              <span className="w-5 text-center">🛡</span>
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        {/* User footer */}
        <div className="px-4 py-4 border-t border-white/10">
          <p className="text-xs truncate mb-2" style={{ color: 'rgba(255,255,255,0.6)', fontFamily: 'Inter, system-ui, sans-serif' }}>{user?.email}</p>
          <button
            onClick={handleLogout}
            className="w-full text-xs py-2 rounded-lg transition-all hover:bg-white/10"
            style={{ color: 'rgba(255,255,255,0.7)', fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile top bar */}
        <header className="md:hidden px-4 py-3 border-b flex items-center justify-between" style={{ background: '#5C3D5E', borderColor: 'rgba(255,255,255,0.1)' }}>
          <span className="font-semibold text-white" style={{ fontFamily: 'Fraunces, Georgia, serif' }}>Ready2Care</span>
          <button onClick={handleLogout} className="text-xs" style={{ color: '#E8A0B0', fontFamily: 'Inter, system-ui, sans-serif' }}>Sign out</button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <Outlet />
        </main>

        {/* Bottom tab nav — mobile */}
        <nav className="md:hidden flex border-t" style={{ background: '#ffffff', borderColor: '#EDE0E8' }}>
          {navItems.filter(i => i.mobile).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors ${isActive ? 'font-semibold' : ''}`
              }
              style={({ isActive }) => ({
                color: isActive ? '#5C3D5E' : '#8B6E8D',
                fontFamily: 'Inter, system-ui, sans-serif',
              })}
            >
              <span className="text-lg leading-none">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
          <NavLink
            to="/settings"
            className={({ isActive }) => `flex-1 flex flex-col items-center gap-0.5 py-2.5 text-xs transition-colors ${isActive ? 'font-semibold' : ''}`}
            style={({ isActive }) => ({ color: isActive ? '#5C3D5E' : '#8B6E8D', fontFamily: 'Inter, system-ui, sans-serif' })}
          >
            <span className="text-lg leading-none">⚙</span>
            <span>More</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
