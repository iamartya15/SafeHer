import api from './api';

export const register = async (userData) => {
  const response = await api.post('/auth/register', userData);
  // In dev mode, backend returns tokens + user for immediate auto-login
  if (response.data.success && response.data.accessToken && response.data.user) {
    localStorage.setItem('accessToken', response.data.accessToken);
    // Refresh tokens live only in the HttpOnly cookie, never in
    // localStorage. This also purges copies stored by older builds.
    localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(response.data.user));
  }
  return response.data;
};

export const verifyEmail = async (token) => {
  const response = await api.get(`/auth/verify-email?token=${token}`);
  return response.data;
};

export const login = async (credentials) => {
  const response = await api.post('/auth/login', credentials);
  if (response.data.success) {
    localStorage.setItem('accessToken', response.data.accessToken);
    // Refresh tokens live only in the HttpOnly cookie, never in
    // localStorage. This also purges copies stored by older builds.
    localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(response.data.user));
  }
  return response.data;
};

export const loginWithGoogle = async (idToken) => {
  const response = await api.post('/auth/google', { idToken });
  if (response.data.success) {
    localStorage.setItem('accessToken', response.data.accessToken);
    // Refresh tokens live only in the HttpOnly cookie, never in
    // localStorage. This also purges copies stored by older builds.
    localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(response.data.user));
  }
  return response.data;
};

export const logout = async () => {
  try {
    // The server revokes the session from the HttpOnly cookie.
    await api.post('/auth/logout', {});
  } catch (err) {
    console.error('Logout error on backend:', err);
  } finally {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  }
};

export const forgotPassword = async (email) => {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
};

export const resetPassword = async (token, password) => {
  const response = await api.post(`/auth/reset-password?token=${token}`, { password });
  return response.data;
};

export const getProfile = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const updateProfile = async (profileData) => {
  const response = await api.put('/auth/profile', profileData);
  if (response.data.success) {
    // Sync local storage user
    const existing = JSON.parse(localStorage.getItem('user') || '{}');
    localStorage.setItem('user', JSON.stringify({ ...existing, ...response.data.user }));
  }
  return response.data;
};

export const uploadAvatar = async (formData) => {
  const response = await api.put('/auth/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
  if (response.data.success) {
    const existing = JSON.parse(localStorage.getItem('user') || '{}');
    localStorage.setItem('user', JSON.stringify({ ...existing, avatar: response.data.avatar }));
  }
  return response.data;
};
