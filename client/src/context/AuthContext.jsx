import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
} from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(() => getStoredUser());
  const [checking, setChecking] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    async function verifySession() {
      if (!token) {
        setChecking(false);
        return;
      }
      try {
        const res = await apiRequest('/api/users/me', { token });
        if (active && res?.user) {
          setUser(res.user);
          setStoredAuth(token, res.user);
        }
      } catch (err) {
        if (active && (err.status === 401 || err.status === 404)) {
          clearStoredAuth();
          setToken('');
          setUser(null);
        }
      } finally {
        if (active) setChecking(false);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, [token]);

  async function login(email, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      token: '',
    });
    setStoredAuth(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  async function signup(payload) {
    const res = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: payload,
      token: '',
    });
    setStoredAuth(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function updateUserState(nextUser) {
    setUser(nextUser);
    setStoredAuth(token, nextUser);
  }

  function logout() {
    clearStoredAuth();
    setToken('');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        checking,
        isAuthenticated: Boolean(token && user),
        login,
        signup,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
