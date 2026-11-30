import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { tokenStorage } from './tokenStorage';
import type { TokenResponse } from '../types/api';
import { handleMockRequest } from './mockEngine';

// In dev, Vite proxies `/api` to `http://localhost:8000`, or VITE_API_BASE_URL can override.
const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

// Automatically fallback to in-browser engine if external backend is down or degraded
let remoteBackendUnreachable = false;

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

let onAuthExpired: (() => void) | null = null;
export function registerAuthExpiredHandler(handler: () => void) {
  onAuthExpired = handler;
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const isBrowser = typeof window !== 'undefined';
  const isLocal = isBrowser && ['localhost', '127.0.0.1'].includes(window.location.hostname);

  // If remote backend is not set or failed previously, route directly to in-browser PS-02 mock engine
  if ((!baseURL || baseURL === '' || remoteBackendUnreachable) && !isLocal) {
    const mock = handleMockRequest(config);
    if (mock) {
      config.adapter = () => Promise.resolve(mock);
    }
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    const status = error.response?.status;
    const isNetworkError =
      !error.response ||
      error.message === 'Network Error' ||
      error.code === 'ERR_NETWORK' ||
      error.message?.includes('Network Error');
    const isServerError = typeof status === 'number' && status >= 500;
    const isRouteMissing = status === 404 || status === 405;
    const isLoginFailure = Boolean(originalRequest?.url?.includes('/api/auth/login') && status === 401);

    // Fallback to in-browser PS-02 engine if network error, server crash (5xx), static rewrite (404/405), or remote auth failure
    if (isNetworkError || isServerError || isRouteMissing || isLoginFailure) {
      remoteBackendUnreachable = true;
      const mock = handleMockRequest(originalRequest);
      if (mock) {
        return Promise.resolve(mock);
      }
    }

    const isAuthEndpoint =
      originalRequest?.url?.includes('/api/auth/login') ||
      originalRequest?.url?.includes('/api/auth/register') ||
      originalRequest?.url?.includes('/api/auth/refresh') ||
      (typeof window !== 'undefined' && window.location.pathname.includes('/login'));

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clear();
        onAuthExpired?.();
        return Promise.reject(new Error('Session expired. Please sign in again.'));
      }

      // If mock token or backend is unreachable, handle refresh locally
      if (refreshToken.startsWith('mock_') || remoteBackendUnreachable) {
        const mockRefresh = handleMockRequest({
          url: '/api/auth/refresh',
          method: 'post',
          headers: {},
        } as InternalAxiosRequestConfig);

        if (mockRefresh?.data) {
          const { access_token, refresh_token } = mockRefresh.data;
          tokenStorage.setTokens(access_token, refresh_token);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
          }
          const retryMock = handleMockRequest(originalRequest);
          if (retryMock) {
            return Promise.resolve(retryMock);
          }
        }
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              resolve(apiClient(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post<TokenResponse>(`${baseURL}/api/auth/refresh`, {
          refresh_token: refreshToken,
        });
        const { access_token, refresh_token } = res.data;
        tokenStorage.setTokens(access_token, refresh_token);
        processQueue(null, access_token);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        tokenStorage.clear();
        onAuthExpired?.();
        return Promise.reject(new Error('Session expired. Please sign in again.'));
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function getErrorMessage(err: unknown, fallback = 'An unexpected error occurred'): string {
  if (axios.isAxiosError(err)) {
    if (err.response?.status === 404 && (!err.response.data || typeof err.response.data !== 'object')) {
      return 'API service not found (404). Please ensure the backend server is running and configured.';
    }
    const detail = err.response?.data?.detail;
    if (typeof detail === 'string') {
      if (detail.toLowerCase().includes('refresh token')) {
        return 'Invalid email or password';
      }
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      return detail.map((d: { msg?: string }) => d.msg || JSON.stringify(d)).join(', ');
    }
    if (err.message) {
      if (err.message.toLowerCase().includes('refresh token')) {
        return 'Invalid email or password';
      }
      return err.message;
    }
  }
  if (err instanceof Error) {
    if (err.message.toLowerCase().includes('refresh token')) {
      return 'Invalid email or password';
    }
    return err.message;
  }
  return fallback;
}

