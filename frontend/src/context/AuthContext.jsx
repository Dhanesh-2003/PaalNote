import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState({
    loading: true,
    user: null,
    profile: null,
  });

  const loadSession = async () => {
    try {
      const res = await api.get("/auth/me");
      setSession({
        loading: false,
        user: res.data.data.user,
        profile: res.data.data.profile,
      });
    } catch {
      setSession({ loading: false, user: null, profile: null });
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const loginWithResponse = ({ user, profile }) => {
    setSession({ loading: false, user, profile });
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore logout network errors when clearing client state
    }
    setSession({ loading: false, user: null, profile: null });
  };

  return (
    <AuthContext.Provider value={{ ...session, loginWithResponse, logout, refreshSession: loadSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
