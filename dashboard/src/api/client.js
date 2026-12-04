import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',   // set VITE_API_URL for the hosted site
  timeout: 30000   // NEW: give up after 30 seconds instead of waiting forever
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// NEW: if the server says "your login is no longer valid" on a normal page, log out and go to /login.
// (Login and delete-account also answer 401 for a wrong password, so they are skipped.)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    const isPasswordCheck = url.includes('/auth/login') || url.includes('/auth/delete-account');
    if (err.response?.status === 401 && !isPasswordCheck) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') window.location.assign('/login?expired=1');
    }
    return Promise.reject(err);
  }
);

// NEW: turns any failed request into one plain sentence for the screen.
// Usage:  catch (err) { setError(explainError(err, 'Could not load reports')); }
export function explainError(err, fallback) {
  if (err?.code === 'ECONNABORTED') {
    return 'The server took too long to answer. If it was asleep it needs about a minute to wake up. Wait a minute and try again.';
  }
  if (!err?.response) {
    return 'Cannot reach the server. Check your internet. If you are online, the server may be waking up; wait a minute and try again.';
  }
  const { status, data } = err.response;
  if (data?.message) return data.message;
  if (status === 429) return 'Too many requests. Please wait a few minutes and try again.';
  if (status === 401) return 'Your login ended. Please log in again.';
  if (status >= 500) return 'The server had a problem. Please try again in a minute.';
  return fallback || `Something went wrong (${status}).`;
}

// NEW: asks the server if it is awake. Never throws. Used by the status banner.
export async function pingServer(timeoutMs = 8000) {
  try {
    await api.get('/health', { timeout: timeoutMs });
    return { ok: true };
  } catch (err) {
    return { ok: false, slow: err?.code === 'ECONNABORTED' };
  }
}

export default api;
