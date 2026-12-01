import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../context/NotificationContext';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from '../context/i18nContext';
import {
  Shield,
  Bell,
  Menu,
  X,
  LogOut,
  User,
  HeartHandshake,
  LayoutDashboard,
  ShieldPlus,
  ChevronDown,
  Settings,
  Sun,
  Moon,
  PhoneCall,
  Languages
} from 'lucide-react';

import { getAvatarSrc } from '../utils/avatar';
import { formatTime } from '../utils/dateFormatter';

const THEME_META = {
  dark:   { icon: Moon,    tip: 'Dark mode'   },
  light:  { icon: Sun,     tip: 'Light mode'  },
};

// Two-state toggle: dark <-> light. When the stored theme is 'system',
// show (and flip from) the theme that is actually rendered.
const ThemeToggleButton = ({ theme, toggleTheme }) => {
  const effective =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;
  const meta = THEME_META[effective] || THEME_META.dark;
  const Icon = meta.icon;
  return (
    <button
      onClick={toggleTheme}
      className="relative p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full transition-all duration-300 hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:outline-none"
      style={{
        color: effective === 'dark' ? '#c084fc' : '#f59e0b',
        backgroundColor: 'var(--hover-bg)'
      }}
      aria-label={meta.tip}
      title={meta.tip}
    >
      <span key={effective} className="theme-icon-enter inline-flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </span>
    </button>
  );
};

export const Navbar = () => {
  const { user, logout, isAuthenticated, activeWorkspace, setActiveWorkspace } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const { notifications, unreadCount, markAllRead, markRead } = useNotifications();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const dropdownRef = useRef(null);
  const profileMenuRef = useRef(null);
  const hamburgerRef = useRef(null);
  const moreMenuRef = useRef(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setShowNotifications(false);
    setShowProfileMenu(false);
    setShowMoreMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (mobileMenuOpen) { setMobileMenuOpen(false); hamburgerRef.current?.focus(); }
      if (showNotifications) setShowNotifications(false);
      if (showProfileMenu) setShowProfileMenu(false);
      if (showMoreMenu) setShowMoreMenu(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, showNotifications, showProfileMenu, showMoreMenu]);

  useEffect(() => {
    const fn = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setShowNotifications(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) setShowProfileMenu(false);
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) setShowMoreMenu(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  const handleToggleNotifications = () => {
    setShowNotifications(!showNotifications);
    setShowProfileMenu(false);
  };

  const handleMarkAllRead = async () => {
    await markAllRead();
  };

  const handleNotificationClick = async (notif) => {
    try {
      if (!notif.read) {
        await markRead(notif._id);
      }
      setShowNotifications(false);
      setMobileMenuOpen(false);
      if (notif.type === 'guardian_request') navigate('/guardian');
      else if (notif.type === 'sos') navigate(user?.role === 'guardian' ? '/guardian' : '/dashboard');
    } catch (err) {
      console.error('Failed to process notification:', err);
    }
  };

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;
  const userRoles = user?.roles?.length > 0 ? user.roles : [user?.role || 'user'];

  // 2.1 correction: authenticated destinations have ONE primary home.
  // Signed-in users navigate app sections from the sidebar (desktop) or
  // the mobile drawer; the top bar carries public pages only, so Dashboard
  // and Safety Map no longer appear in both the navbar and the sidebar.
  const primaryLinks = isAuthenticated
    ? [
        { name: t('navHome'), path: '/' },
        { name: t('navAwareness'), path: '/awareness' },
      ]
    : [
        { name: t('navHome'), path: '/' },
        { name: t('navSafetyMap'), path: '/map' },
        { name: t('navAwareness'), path: '/awareness' },
      ];

  // App sections as listed in the sidebar; used by the mobile drawer,
  // which is the only navigation on small screens (sidebar is md+).
  const appLinks = [
    { name: t('navDashboard'), path: '/dashboard' },
    { name: t('navSosCenter'), path: '/sos' },
    { name: t('navJourney'), path: '/journey' },
    { name: t('navSafetyMap'), path: '/map' },
    { name: t('navSafePlaces'), path: '/nearby' },
    { name: t('navReportIncident'), path: '/report-incident' },
    { name: t('navAiAssistant'), path: '/ai' },
  ];
  const accountLinks = [
    { name: t('navMyProfile'), path: '/profile' },
    { name: t('navTrustedContacts'), path: '/guardian' },
    { name: t('navSettings'), path: '/settings' },
  ];
  const APP_ROUTES = ['/dashboard', '/sos', '/map', '/nearby', '/report-incident', '/ai', '/guardian', '/profile', '/settings', '/admin'];
  const onAppRoute = APP_ROUTES.includes(location.pathname);

  // 2.1 navigation dedupe: the overflow menu carries public information
  // only. Signed-in sections (SOS Center, SafePlaces, Report Incident, AI
  // Assistant) live in exactly one place, the app sidebar, and are reached
  // via Dashboard. They were previously listed here AND in the sidebar AND
  // in quick actions, so the same options appeared three times per screen.
  const moreLinks = [
    { name: t('navGuestSos'), path: '/guest-sos' },
    { name: t('navMissing'), path: '/missing-women' },
    { name: t('navReports'), path: '/reports' },
    { name: t('navSchemes'), path: '/schemes-rights' },
    { name: t('navFakeCall'), path: '/fake-call' },
    { name: t('navAbout') || 'About', path: '/about' },
  ];

  const adminGuardianLinks = [
    { name: 'Admin Dashboard', path: '/admin', protected: true, roles: ['admin'] },
    { name: 'Guardian Command Center', path: '/guardian', protected: true, roles: ['guardian', 'admin'] },
  ];

  const filterLinks = (links) => links.filter((link) => {
    if (!link.protected) return true;
    if (!isAuthenticated) return false;
    if (!link.roles) return true;
    if (link.roles.includes(activeWorkspace)) {
      if (link.path === '/admin' && activeWorkspace !== 'admin') return false;
      return true;
    }
    if (activeWorkspace === 'user' && link.path === '/guardian') return userRoles.includes('guardian');
    return false;
  });

  const filteredPrimary = filterLinks(primaryLinks);
  const filteredMore = filterLinks(moreLinks);
  const filteredAdmin = filterLinks(adminGuardianLinks);

  // Round-2 declutter: for signed-out visitors the header's red pill
  // IS the Guest SOS action, so listing Guest SOS again inside the
  // More menu / drawer only adds congestion. Signed-in users keep it
  // in the menu because their pill leads to the SOS Center instead.
  const moreMenuLinks = filteredMore.filter(
    (link) => isAuthenticated || link.path !== '/guest-sos'
  );

  const renderNotificationList = () => (
    <>
      <div className="px-4 py-3 flex justify-between items-center" style={{ borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
        <span className="text-xs font-semibold text-purple-500">Notifications</span>
        {unreadCount > 0 && (
          <button onClick={handleMarkAllRead} className="text-[10px] hover:underline" style={{ color: 'var(--text-muted)' }}>
            Mark all read
          </button>
        )}
      </div>
      <div className="max-h-72 overflow-y-auto overscroll-contain">
        {notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center gap-2">
            <Bell className="w-6 h-6" style={{ color: 'var(--text-muted)' }} />
            <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>No notifications yet.</p>
            <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Guardian requests and SOS alerts appear here.</p>
          </div>
        ) : (
          notifications.map((notif) => (
            <div
              key={notif._id}
              onClick={() => handleNotificationClick(notif)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleNotificationClick(notif)}
              className="p-3 cursor-pointer transition-colors"
              style={{
                borderBottom: '1px solid var(--border-muted)',
                backgroundColor: !notif.read ? 'rgba(168, 85, 247, 0.06)' : 'transparent',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = !notif.read ? 'rgba(168, 85, 247, 0.06)' : 'transparent'; }}
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-medium" style={{ color: !notif.read ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{notif.title}</span>
                <span className="text-[9px] ml-2 shrink-0" style={{ color: 'var(--text-muted)' }}>
                  {formatTime(notif.createdAt)}
                </span>
              </div>
              <p className="text-[11px] mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>{notif.message}</p>
            </div>
          ))
        )}
      </div>
    </>
  );

  const renderMobileDrawer = () => (
    createPortal(
      <>
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[999]" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        <div
          className="fixed top-3 right-3 bottom-3 w-[min(280px,84vw)] z-[1000] shadow-2xl flex flex-col rounded-3xl overflow-hidden"
          style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}
          role="dialog" aria-modal="true" aria-label="Navigation menu"
        >
          <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border-color)' }}>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-fuchsia-500" />
              <span className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>SafeHer AI</span>
            </div>
            <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-full transition-colors" style={{ color: 'var(--text-secondary)' }} aria-label="Close menu">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-color)' }}>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Language</span>
            <button
              onClick={() => toggleLanguage()}
              className="px-3.5 py-2 font-bold text-xs rounded-lg flex items-center gap-1.5"
              style={{ backgroundColor: 'rgba(168, 85, 247, 0.14)', color: 'var(--brand)', border: '1px solid rgba(168, 85, 247, 0.35)' }}
            >
              <Languages className="w-3.5 h-3.5" /> {language === 'en' ? 'हिन्दी' : 'English'}
            </button>
          </div>


          <div className="flex-1 overflow-y-auto px-3 py-4">
            <nav className="space-y-1.5">
              {[
                ...(isAuthenticated
                  ? [
                      { heading: t('navMain') },
                      ...appLinks, ...filteredAdmin,
                      { heading: t('navAccount') },
                      ...accountLinks,
                      { heading: t('navPublicInfo') },
                      ...moreMenuLinks,
                    ]
                  : [...filteredPrimary, ...moreMenuLinks]),
              ].map((link) => {
                if (link.heading) {
                  return (
                    <span key={`h-${link.heading}`} className="block px-4 pt-4 pb-1.5 text-[9px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                      {link.heading}
                    </span>
                  );
                }
                const displayName = link.name;
                const active = isActive(link.path);
                return (
                  <Link key={link.name} to={link.path} onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-colors ${active ? 'text-fuchsia-400' : ''}`}
                    style={{
                      color: active ? undefined : 'var(--text-secondary)',
                      backgroundColor: active ? 'rgba(168, 85, 247, 0.12)' : undefined,
                      border: active ? '1px solid rgba(168, 85, 247, 0.2)' : undefined,
                    }}
                  >{displayName}</Link>
                );
              })}
            </nav>
            {!isAuthenticated && (
              <div className="mt-4 pt-4 space-y-3" style={{ borderTop: '1px solid var(--border-color)' }}>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="btn-secondary w-full text-center text-sm py-2.5 block">Login</Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="btn-primary w-full text-center text-sm py-2.5 block">Sign Up</Link>
              </div>
            )}
          </div>
          {isAuthenticated && (
            <div className="px-3 py-3" style={{ borderTop: '1px solid var(--border-color)' }}>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-red-400 hover:text-red-300 transition-colors"
                style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)' }}
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          )}
        </div>
      </>,
      document.body
    )
  );

  return (
    <>
      <nav className="sticky top-0 z-40 px-4 md:px-8 py-3 flex items-center justify-between backdrop-blur-md border-b border-white/10 bg-slate-950/80">
        
        {/* Logo */}
        <Link to="/" onClick={(e) => brandHomeClick(e, navigate, location.pathname)} className="flex items-center gap-2 text-xl font-bold bg-gradient-to-r from-fuchsia-400 to-purple-400 bg-clip-text text-transparent shrink-0">
          <Shield className="w-6 h-6 text-fuchsia-500 fill-fuchsia-500/10 shrink-0" />
          <span>
            SafeHer{' '}
            <span className="font-extrabold text-sm px-1.5 py-0.5 rounded bg-purple-600/30 border border-purple-500/30 text-purple-300">AI</span>
          </span>
        </Link>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center gap-6 lg:ml-8">
          {filteredPrimary.map((link) => (
            <Link key={link.name} to={link.path}
              aria-current={isActive(link.path) ? 'page' : undefined}
              className={`text-sm font-medium transition-colors hover:text-purple-400 ${isActive(link.path) ? 'text-fuchsia-400 font-semibold' : ''}`}
              style={{ color: isActive(link.path) ? undefined : 'var(--text-secondary)' }}
            >{link.name}</Link>
          ))}

          <div className="relative" ref={moreMenuRef}>
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="flex items-center gap-1 text-sm font-medium transition-colors hover:text-purple-400 focus:outline-none"
              style={{ color: 'var(--text-secondary)' }}
              aria-expanded={showMoreMenu}
            >
              More <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showMoreMenu && (
              <div className="absolute top-full left-0 mt-4 w-64 rounded-2xl overflow-hidden shadow-2xl z-50 px-2 py-2.5 border border-white/10"
                style={{ background: 'var(--dropdown-bg)' }}>
                <span className="block px-3 pt-1.5 pb-1 text-[9px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                  {t('navPublicInfo')}
                </span>
                {moreMenuLinks.map((link) => (
                  <Link key={link.name} to={link.path}
                    onClick={() => setShowMoreMenu(false)}
                    className="block px-3 py-3 rounded-lg text-sm transition-colors hover:bg-white/5 hover:text-purple-400"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {link.name}
                  </Link>
                ))}
                {filteredAdmin.length > 0 && (
                  <>
                    <div className="my-2 mx-1" style={{ borderTop: '1px solid var(--border-muted)' }} />
                    <span className="block px-3 pt-1 pb-1 text-[9px] font-extrabold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                      Workspace
                    </span>
                    {filteredAdmin.map((link) => (
                      <Link key={link.name} to={link.path}
                        onClick={() => setShowMoreMenu(false)}
                        className="block px-3 py-3 rounded-lg text-sm transition-colors hover:bg-white/5 hover:text-purple-400"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {link.name}
                      </Link>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Actions: Guest SOS, i18n, Theme, User */}
        <div className="hidden lg:flex items-center gap-3">
          
          {/* Prominent red emergency callout: signed-in users go to
              their Emergency SOS page, guests to the no-login Guest SOS. */}
          <Link
            to={isAuthenticated ? '/sos' : '/guest-sos'}
            className="bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs px-3.5 py-2.5 rounded-full flex items-center gap-1.5 shadow-md shadow-red-950/50 uppercase tracking-wider transition-all hover:scale-105"
          >
            <PhoneCall className="w-4 h-4" />
            <span>{isAuthenticated ? t('navSosCenter') : t('navGuestSos')}</span>
          </Link>

          {/* Language Switcher */}
          <button
            onClick={() => toggleLanguage()}
            className="px-2.5 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-1 transition-colors"
            title="Switch Language"
          >
            <Languages className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>{language === 'en' ? 'HI' : 'EN'}</span>
          </button>

          <ThemeToggleButton theme={theme} toggleTheme={toggleTheme} />

          {isAuthenticated ? (
            <div className="relative" ref={profileMenuRef}>
              <button onClick={() => { setShowProfileMenu(!showProfileMenu); setShowNotifications(false); }}
                className="flex items-center gap-2 focus:outline-none pl-2 border-l border-white/10"
              >
                <img src={getAvatarSrc(user.avatar, user.name)} alt={user.name}
                  className="w-8 h-8 rounded-full object-cover border border-purple-500/30"
                  onError={(e) => { e.target.src = getAvatarSrc('', user.name); }}
                />
                <span className="hidden md:block max-w-[120px] truncate text-xs font-semibold text-slate-200">{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-3 w-56 rounded-xl overflow-hidden shadow-2xl z-50 py-1.5 border border-white/10 bg-slate-900">
                  <div className="px-4 py-2.5 border-b border-white/10">
                    <p className="text-xs font-bold truncate text-white">{user.name}</p>
                    <p className="text-[10px] truncate text-slate-400">{user.email}</p>
                    {user.role && <p className="text-[10px] truncate text-purple-300 capitalize mt-0.5">{user.role} account</p>}
                  </div>
                  {!onAppRoute && (
                    <Link to="/dashboard" onClick={() => setShowProfileMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-300 hover:text-white">
                      <LayoutDashboard className="w-4 h-4 text-purple-400" /> Dashboard
                    </Link>
                  )}
                  <Link to="/profile" onClick={() => setShowProfileMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-300 hover:text-white">
                    <User className="w-4 h-4 text-purple-400" /> My Profile
                  </Link>
                  <Link to="/guardian" onClick={() => setShowProfileMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-300 hover:text-white">
                    <HeartHandshake className="w-4 h-4 text-purple-400" /> Trusted Contacts
                  </Link>
                  <Link to="/settings" onClick={() => setShowProfileMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-xs text-slate-300 hover:text-white">
                    <Settings className="w-4 h-4 text-purple-400" /> Settings
                  </Link>
                  <button onClick={() => { setShowProfileMenu(false); handleLogout(); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-red-400 hover:text-red-300">
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="text-xs font-semibold px-3 py-2 text-slate-300 hover:text-white">Sign In</Link>
              <Link to="/register" className="btn-primary py-2 px-4 text-xs font-bold">Get Started</Link>
            </div>
          )}
        </div>

        {/* Mobile bar: the single emergency action, the theme toggle
            (owner asked for it up top, not buried in the drawer) and
            the hamburger. */}
        <div className="flex items-center gap-1.5 lg:hidden">
          <Link to={isAuthenticated ? '/sos' : '/guest-sos'} className="bg-red-600 text-white font-extrabold text-[10px] px-2.5 py-1.5 rounded-full uppercase">SOS</Link>
          <ThemeToggleButton theme={theme} toggleTheme={toggleTheme} />
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-300" aria-label="Menu">
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

      </nav>
      {mobileMenuOpen && renderMobileDrawer()}
    </>
  );
};

export default Navbar;
