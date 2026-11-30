import { createContext, useState, useEffect } from 'react';
import * as authService from '../services/authService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeWorkspace, setActiveWorkspaceState] = useState(() => {
    return localStorage.getItem('activeWorkspace') || 'user';
  });

  const setActiveWorkspace = (workspace) => {
    setActiveWorkspaceState(workspace);
    localStorage.setItem('activeWorkspace', workspace);
  };

  useEffect(() => {
    if (user) {
      const userRoles = user.roles && user.roles.length > 0 ? user.roles : [user.role || 'user'];
      if (!userRoles.includes(activeWorkspace)) {
        setActiveWorkspace(userRoles[0]);
      }
    }
  }, [user, activeWorkspace]);

  // Sync user state from localStorage and verify session on mount.
  // 2.1 fix: route guards used to block on `loading` until getProfile()
  // returned, so a logged-in user opening /login or /register sat on a
  // "Verifying Session..." spinner for as long as the backend took to
  // answer (cold starts can take tens of seconds). Now the saved session
  // is restored optimistically and loading ends immediately; verification
  // continues in the background and only a confirmed 401 (after the
  // client's refresh attempt) clears the session. API calls themselves
  // remain token-guarded server-side, so this does not weaken security.
  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('accessToken');

    if (!savedUser || !token) {
      setLoading(false);
      return;
    }

    let restored = null;
    try {
      restored = JSON.parse(savedUser);
    } catch (parseErr) {
      localStorage.removeItem('user');
      localStorage.removeItem('accessToken');
      setLoading(false);
      return;
    }

    setUser(restored);
    setLoading(false);

    // Background verification: refresh the saved profile; clear the
    // session only when the server definitively rejects it.
    (async () => {
      try {
        const data = await authService.getProfile();
        if (data.success && data.user) {
          setUser(data.user);
          localStorage.setItem('user', JSON.stringify(data.user));
        }
      } catch (err) {
        if (err.response?.status === 401) {
          setUser(null);
          localStorage.removeItem('user');
          localStorage.removeItem('accessToken');
        }
        // Any other failure (network, cold start, 5xx) keeps the restored
        // session; the next API call will surface real auth errors.
      }
    })();
  }, []);

  const login = async (credentials) => {
    setLoading(true);
    try {
      const data = await authService.login(credentials);
      if (data.success && data.user) {
        setUser(data.user);
        // Persist user in localStorage (authService also does this, but be explicit)
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    setLoading(true);
    try {
      const data = await authService.register(userData);
      // In dev mode, backend returns tokens + user — set state for immediate auto-login
      if (data.success && data.user && data.accessToken) {
        setUser(data.user);
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.logout();
    } catch (err) {
      console.error('Logout error:', err);
      // Even if the server call fails, clear local storage manually
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    } finally {
      // Always clear in-memory user state
      setUser(null);
      setLoading(false);
    }
  };

  const updateProfile = async (profileData) => {
    const data = await authService.updateProfile(profileData);
    if (data.success && data.user) {
      setUser(data.user);
    }
    return data;
  };

  const updateAvatarState = (avatarUrl) => {
    setUser((prev) => (prev ? { ...prev, avatar: avatarUrl } : null));
  };

  const loginWithGoogle = async (idToken) => {
    setLoading(true);
    try {
      const data = await authService.loginWithGoogle(idToken);
      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  const refreshSession = async () => {
    try {
      const data = await authService.getProfile();
      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (err) {
      console.error('Failed to refresh session', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        register,
        logout,
        updateProfile,
        updateAvatarState,
        refreshSession,
        activeWorkspace,
        setActiveWorkspace,
        isAuthenticated: !!user
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
