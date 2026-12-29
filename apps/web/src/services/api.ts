import axios from 'axios';
import { clearSession, saveSession } from '@/lib/session';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

// One refresh call at a time, even when several requests fail together.
let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('refresh_token');
  if (!refreshToken) return null;
  try {
    const { data } = await axios.post('/api/auth/refresh', { refreshToken });
    saveSession(data);
    return data.access_token as string;
  } catch {
    return null;
  }
}

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/login-pin', '/auth/refresh', '/auth/logout'];

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err.config;
    const url = typeof original?.url === 'string' ? original.url : '';
    const isAuthCall = PUBLIC_AUTH_PATHS.some((p) => url.includes(p));
    if (err.response?.status !== 401 || !original || original._retry || isAuthCall) {
      return Promise.reject(err);
    }
    original._retry = true;
    const current = refreshing ?? refreshAccessToken();
    refreshing = current;
    const token = await current;
    if (refreshing === current) refreshing = null;
    if (token) {
      original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
      return api(original);
    }
    clearSession();
    if (window.location.pathname !== '/login') window.location.href = '/login';
    return Promise.reject(err);
  },
);

export default api;
