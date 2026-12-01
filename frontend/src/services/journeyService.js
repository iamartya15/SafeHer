import api from './api';

export const startJourney = async (data) => {
  const response = await api.post('/journeys/start', data);
  return response.data;
};

export const getMyActiveJourney = async () => {
  const response = await api.get('/journeys/my-active');
  return response.data;
};

export const getGuardianJourneys = async () => {
  const response = await api.get('/journeys/guardian-active');
  return response.data;
};

export const updateJourneyLocation = async (id, latitude, longitude) => {
  const response = await api.post(`/journeys/${id}/location`, { latitude, longitude });
  return response.data;
};

// Fire-and-forget variant for when the traveller's page is going away
// (tab closed, app backgrounded): fetch with keepalive lets the request
// complete even while the page unloads, which the axios client cannot
// promise. Same endpoint and Bearer auth as updateJourneyLocation.
export const updateJourneyLocationBeacon = (id, latitude, longitude) => {
  const token = localStorage.getItem('accessToken');
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
  return fetch(`${baseUrl}/journeys/${id}/location`, {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ latitude, longitude })
  }).catch(() => {});
};

export const confirmArrived = async (id) => {
  const response = await api.post(`/journeys/${id}/arrived`, {});
  return response.data;
};

export const extendJourney = async (id, minutes) => {
  const response = await api.post(`/journeys/${id}/extend`, { minutes });
  return response.data;
};

export const cancelJourney = async (id) => {
  const response = await api.post(`/journeys/${id}/cancel`, {});
  return response.data;
};

// Public tracking — the share token is the credential, no login needed.
export const trackJourney = async (token) => {
  const response = await api.get(`/journeys/track/${token}`);
  return response.data;
};
