import { Fragment } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getAvatarSrc } from '../utils/avatar';
import {
  LayoutDashboard,
  ShieldAlert,
  Map,
  PlusCircle,
  MapPin,
  Bot,
  User,
  HeartHandshake,
  ShieldPlus,
  LogOut,
  Settings,
  Navigation,
} from 'lucide-react';

export const Sidebar = () => {
  const { user, logout, activeWorkspace, setActiveWorkspace } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname === path;

  // 2.1.1: one predictable structure. Main = the app, Account = the person.
  const allMenuItems = [
    { name: 'Dashboard',       path: '/dashboard',       icon: LayoutDashboard, roles: ['user'], section: 'main' },
    { name: 'Emergency SOS',   path: '/sos',             icon: ShieldAlert,     roles: ['user'], section: 'main' },
    { name: 'Journey Share',   path: '/journey',         icon: Navigation,      roles: ['user'], section: 'main' },
    { name: 'Safety Map',      path: '/map',             icon: Map,             roles: ['user'], section: 'main' },
    { name: 'Safe Places',     path: '/nearby',          icon: MapPin,          roles: ['user'], section: 'main' },
    { name: 'Report Incident', path: '/report-incident', icon: PlusCircle,      roles: ['user'], section: 'main' },
    { name: 'AI Assistant',    path: '/ai',              icon: Bot,             roles: ['user'], section: 'main' },
    { name: 'Admin Dashboard', path: '/admin',           icon: ShieldPlus,      roles: ['admin'], section: 'main' },
    { name: 'My Profile',      path: '/profile',         icon: User,            roles: ['user', 'guardian', 'admin'], section: 'account' },
    { name: 'Trusted Contacts',path: '/guardian',        icon: HeartHandshake,  roles: ['user', 'guardian', 'admin'], section: 'account' },
    { name: 'Settings',        path: '/settings',        icon: Settings,        roles: ['user', 'guardian', 'admin'], section: 'account' },
  ];

  const userRoles = user?.roles?.length > 0 ? user.roles : [user?.role || 'user'];
  const hasMultipleWorkspaces = userRoles.length > 1;

  const menuItems = allMenuItems.filter((item) => {
    if (item.roles.includes(activeWorkspace)) {
      if (item.path === '/admin' && activeWorkspace !== 'admin') return false;
      return true;
    }
    if (activeWorkspace === 'user' && item.path === '/guardian') {
      return userRoles.includes('guardian');
    }
    return false;
  });

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <aside className="w-64 min-h-[calc(100vh-57px)] hidden md:flex flex-col p-4 gap-4 select-none backdrop-blur-lg"
      style={{
        background: 'var(--bg-card)',
        borderRight: '1px solid var(--border-muted)',
      }}
    >
      {/* Profile Section */}
      <div className="flex items-center gap-3 p-2 rounded-xl"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-muted)' }}
      >
        <img
          src={getAvatarSrc(user?.avatar, user?.name)}
          alt={user?.name || 'User avatar'}
          className="w-10 h-10 rounded-full object-cover border border-purple-500/30"
          onError={(e) => { e.target.src = getAvatarSrc('', user?.name); }}
        />
        <div className="overflow-hidden">
          <h4 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>{user?.name}</h4>
          <span className="text-[10px] text-purple-400 font-semibold tracking-wider uppercase block">
            {activeWorkspace === 'admin' ? 'Administrator' : activeWorkspace === 'guardian' ? 'Guardian' : 'SafeHer User'}
          </span>
        </div>
      </div>

      {/* Role / Workspace Switcher */}
      {hasMultipleWorkspaces && (
        <div className="space-y-1 px-1">
          <label className="text-[9px] font-extrabold uppercase tracking-widest block" style={{ color: 'var(--text-muted)' }}>
            Select Workspace
          </label>
          <select
            value={activeWorkspace}
            onChange={(e) => {
              const ws = e.target.value;
              setActiveWorkspace(ws);
              if (ws === 'user') navigate('/dashboard');
              else if (ws === 'guardian') navigate('/guardian');
              else if (ws === 'admin') navigate('/admin');
            }}
            className="w-full rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-purple-500/50 cursor-pointer transition-colors"
            style={{
              background: 'var(--input-bg)',
              border: '1px solid var(--input-border)',
              color: 'var(--text-primary)',
            }}
          >
            {userRoles.includes('user')     && <option value="user">User Dashboard</option>}
            {userRoles.includes('guardian') && <option value="guardian">Guardian Command</option>}
            {userRoles.includes('admin')    && <option value="admin">Admin Dashboard</option>}
          </select>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex flex-col gap-1 flex-1" aria-label="Sidebar navigation">
        {menuItems.map((item, idx) => {
          const Icon = item.icon;
          const showHeading = idx === 0 || menuItems[idx - 1].section !== item.section;
          const displayName = item.name;
          const active = isActive(item.path);
          return (
            <Fragment key={item.name}>
            {showHeading && (
              <span key={`h-${item.section}`} className="px-4 pt-3 pb-1 text-[9px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                {item.section === 'main' ? 'Main' : 'Account'}
              </span>
            )}
            <Link
              key={item.name}
              to={item.path}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group ${
                active
                  ? 'text-fuchsia-400 border-l-4 border-fuchsia-500 shadow-inner'
                  : ''
              }`}
              style={{
                color: active ? undefined : 'var(--text-secondary)',
                backgroundColor: active ? 'rgba(147, 51, 234, 0.15)' : undefined,
              }}
              onMouseEnter={(e) => { if (!active) e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; }}
              onMouseLeave={(e) => { if (!active) e.currentTarget.style.backgroundColor = 'transparent'; }}
            >
              <Icon className={`w-5 h-5 transition-colors ${active ? 'text-fuchsia-400' : 'group-hover:text-purple-400'}`}
                style={{ color: active ? undefined : undefined }}
              />
              <span>{displayName}</span>
            </Link>
            </Fragment>
          );
        })}
      </nav>

      {/* Footer — Logout Only (theme is now in Navbar) */}
      <div className="pt-2" style={{ borderTop: '1px solid var(--border-muted)' }}>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors text-red-500 hover:text-red-400"
          style={{ backgroundColor: 'transparent' }}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.06)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
        >
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
