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
    // Clear any legacy localStorage token so fresh tabs/sessions always require authentication
    localStorage.removeItem("paalnote_token");

    const token = sessionStorage.getItem("paalnote_token");
    if (!token) {
      setSession({ loading: false, user: null, profile: null });
      return;
    }

    try {
      const res = await api.get("/auth/me");
      setSession({
        loading: false,
        user: res.data.data.user,
        profile: res.data.data.profile,
      });
    } catch {
      sessionStorage.removeItem("paalnote_token");
      setSession({ loading: false, user: null, profile: null });
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const loginWithResponse = ({ token, user, profile }) => {
    sessionStorage.setItem("paalnote_token", token);
    setSession({ loading: false, user, profile });
  };

  const logout = () => {
    sessionStorage.removeItem("paalnote_token");
    localStorage.removeItem("paalnote_token");
    setSession({ loading: false, user: null, profile: null });
  };

  return (
    <AuthContext.Provider value={{ ...session, loginWithResponse, logout, refreshSession: loadSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
