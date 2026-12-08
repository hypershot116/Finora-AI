import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000',
  timeout: 30000,
});

export type ConnectionIssue = 'offline' | 'server_unreachable' | null;

const isBrowserOffline = () =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

let activeRequests = 0;
let connectionIssue: ConnectionIssue = isBrowserOffline() ? 'offline' : null;

type NetworkListener = (state: { activeCount: number; issue: ConnectionIssue }) => void;
const listeners = new Set<NetworkListener>();

const notify = () => {
  listeners.forEach((fn) => fn({ activeCount: activeRequests, issue: connectionIssue }));
};

export const subscribeNetworkState = (fn: NetworkListener) => {
  listeners.add(fn);
  fn({ activeCount: activeRequests, issue: connectionIssue });
  return () => {
    listeners.delete(fn);
  };
};

if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    connectionIssue = 'offline';
    notify();
  });
  window.addEventListener('online', () => {
    connectionIssue = null;
    notify();
  });
}

api.interceptors.request.use(
  (config) => {
    if (isBrowserOffline()) {
      connectionIssue = 'offline';
      notify();
      return Promise.reject(new axios.Cancel('Browser is offline'));
    }

    const isSilentPing = config.url?.includes('/status');
    if (!isSilentPing) {
      activeRequests += 1;
      notify();
    }
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    const isSilentPing = response.config?.url?.includes('/status');
    if (!isSilentPing) {
      activeRequests = Math.max(0, activeRequests - 1);
    }
    if (isBrowserOffline()) {
      connectionIssue = 'offline';
    } else if (connectionIssue !== null) {
      connectionIssue = null;
    }
    notify();
    return response;
  },
  (error) => {
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const isSilentPing = error.config?.url?.includes('/status');
    if (!isSilentPing) {
      activeRequests = Math.max(0, activeRequests - 1);
    }

    if (isBrowserOffline()) {
      connectionIssue = 'offline';
    } else if (!error.response && !isSilentPing) {
      connectionIssue = 'server_unreachable';
    }
    notify();

    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.includes('/login');

    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.removeItem('token');
      localStorage.removeItem('finora_ai_key');
      localStorage.removeItem('finora_ai_provider');
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith('finora_') || k.startsWith('finsight_'))
        .forEach((k) => sessionStorage.removeItem(k));
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
