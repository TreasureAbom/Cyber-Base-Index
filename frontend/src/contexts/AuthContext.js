import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const refreshing = useRef(false);

  const tryRefresh = useCallback(async () => {
    if (refreshing.current) return false;
    refreshing.current = true;
    try {
      await axios.post(`${API}/auth/refresh`, {}, { withCredentials: true });
      refreshing.current = false;
      return true;
    } catch {
      refreshing.current = false;
      return false;
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(data);
    } catch (e) {
      // Access token expired - try refresh
      const refreshed = await tryRefresh();
      if (refreshed) {
        try {
          const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
          setUser(data);
          return;
        } catch { /* fall through */ }
      }
      setUser(false);
    } finally {
      setLoading(false);
    }
  }, [tryRefresh]);

  useEffect(() => {
    checkAuth();

    // Auto-refresh access token every 12 minutes (expires at 15)
    const interval = setInterval(async () => {
      if (user) {
        await tryRefresh();
      }
    }, 12 * 60 * 1000);

    return () => clearInterval(interval);
  }, [checkAuth, tryRefresh, user]);

  // Axios interceptor: auto-refresh on 401 for any API call
  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (res) => res,
      async (error) => {
        const originalRequest = error.config;
        if (
          error.response?.status === 401 &&
          !originalRequest._retry &&
          !originalRequest.url.includes('/auth/login') &&
          !originalRequest.url.includes('/auth/register') &&
          !originalRequest.url.includes('/auth/refresh')
        ) {
          originalRequest._retry = true;
          const refreshed = await tryRefresh();
          if (refreshed) {
            return axios(originalRequest);
          }
          setUser(false);
        }
        return Promise.reject(error);
      }
    );
    return () => axios.interceptors.response.eject(interceptor);
  }, [tryRefresh]);

  const login = async (username, password) => {
    const { data } = await axios.post(`${API}/auth/login`, { username, password }, { withCredentials: true });
    setUser(data);
    return data;
  };

  const register = async (username, password) => {
    const { data } = await axios.post(`${API}/auth/register`, { username, password }, { withCredentials: true });
    setUser(data);
    return data;
  };

  const logout = async () => {
    await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    setUser(false);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
