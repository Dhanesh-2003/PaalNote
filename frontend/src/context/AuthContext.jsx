
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import api from "../api/client";

const AuthContext = createContext(null);

const wait = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const waitForBackend = async () => {
  const maxAttempts = 12;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await api.get("/health", { timeout: 8000 });
      console.log("PaalNote backend is ready");
      return true;
    } catch (error) {
      console.log(
        `Backend wake-up attempt ${attempt}/${maxAttempts} failed`
      );

      if (attempt < maxAttempts) {
        await wait(3000);
      }
    }
  }

  throw new Error(
    "PaalNote server is taking longer than expected to start."
  );
};

export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState({
    loading: true,
    user: null,
    profile: null,
  });

  const [backendReady, setBackendReady] = useState(false);
  const [backendError, setBackendError] = useState("");

  const loadSession = async () => {
    setSession((prev) => ({
      ...prev,
      loading: true,
    }));

    setBackendReady(false);
    setBackendError("");

    try {
      // Wait until Render backend wakes up
      await waitForBackend();

      setBackendReady(true);

      // Check existing login session
      try {
        const res = await api.get("/auth/me");

        setSession({
          loading: false,
          user: res.data?.data?.user || null,
          profile: res.data?.data?.profile || null,
        });
      } catch {
        setSession({
          loading: false,
          user: null,
          profile: null,
        });
      }
    } catch (error) {
      setSession({
        loading: false,
        user: null,
        profile: null,
      });

      setBackendError(error.message);
    }
  };

  useEffect(() => {
    loadSession();
  }, []);

  const loginWithResponse = ({ user, profile }) => {
    setSession({
      loading: false,
      user,
      profile,
    });
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setSession({
        loading: false,
        user: null,
        profile: null,
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        ...session,
        backendReady,
        backendError,
        loginWithResponse,
        logout,
        refreshSession: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
