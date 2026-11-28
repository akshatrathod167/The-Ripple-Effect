const ACCESS_KEY = 'rippleops_access_token';
const REFRESH_KEY = 'rippleops_refresh_token';
const REMEMBER_KEY = 'rippleops_remember';

export const tokenStorage = {
  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY) || sessionStorage.getItem(ACCESS_KEY);
  },

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_KEY) || sessionStorage.getItem(REFRESH_KEY);
  },

  isRemembered(): boolean {
    return localStorage.getItem(REMEMBER_KEY) === 'true';
  },

  setTokens(accessToken: string, refreshToken: string, remember?: boolean): void {
    const useLocal =
      remember !== undefined ? remember : this.isRemembered() || Boolean(localStorage.getItem(ACCESS_KEY));
    this.clear();
    if (useLocal) {
      localStorage.setItem(REMEMBER_KEY, 'true');
      localStorage.setItem(ACCESS_KEY, accessToken);
      localStorage.setItem(REFRESH_KEY, refreshToken);
    } else {
      sessionStorage.setItem(ACCESS_KEY, accessToken);
      sessionStorage.setItem(REFRESH_KEY, refreshToken);
    }
  },

  clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(REMEMBER_KEY);
    sessionStorage.removeItem(ACCESS_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
  },
};
