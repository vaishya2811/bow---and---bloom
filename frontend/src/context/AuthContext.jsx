
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  apiRequest,
  refreshAccessToken,
  setAccessToken,
  setTokenRefreshCallback,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);

  // Keep React state synchronized with tokens refreshed by api.js.
  useEffect(() => {
    setTokenRefreshCallback(setToken);

    return () => {
      setTokenRefreshCallback(null);
    };
  }, []);

  // Restore the user's session when the application starts.
  useEffect(() => {
    async function restoreSession() {
      try {
        const newToken = await refreshAccessToken();

        setAccessToken(newToken);
        setToken(newToken);

        const currentUser = await apiRequest(
          "/auth/me",
          {},
          newToken
        );

        setUser(currentUser);
      } catch {
        setAccessToken(null);
        setToken(null);
        setUser(null);
      } finally {
        setInitializing(false);
      }
    }

    restoreSession();
  }, []);

  async function register(userData) {
    return await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify(userData),
    });
  }

  async function login(email, password) {
    setLoading(true);

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setAccessToken(data.access_token);
      setToken(data.access_token);

      const currentUser = await apiRequest(
        "/auth/me",
        {},
        data.access_token
      );

      setUser(currentUser);

      return currentUser;
    } catch (error) {
      setAccessToken(null);
      setToken(null);
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", {
        method: "POST",
      });
    } finally {
      setAccessToken(null);
      setToken(null);
      setUser(null);
    }
  }

  const value = {
    user,
    token,
    loading,
    initializing,
    register,
    login,
    logout,
    isAuthenticated: Boolean(token && user),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
