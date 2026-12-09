import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import authService from "../services/authService";
import userService from "../services/userService";

const AuthContext = createContext(null);

const AUTH_STORAGE_KEY = "jansahayak-auth-user";
const TOKEN_STORAGE_KEY = "jansahayak-token";

function getStoredUser() {
  try {
    const storedUser = localStorage.getItem(AUTH_STORAGE_KEY);
    return storedUser ? JSON.parse(storedUser) : null;
  } catch (error) {
    console.error("Unable to read stored user:", error);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch current user on initial mount if token exists
  useEffect(() => {
    let isMounted = true;
    const initAuth = async () => {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (storedToken) {
        try {
          const res = await authService.getCurrentUser();
          const userData = res?.data || res;
          if (isMounted && userData) {
            setUser(userData);
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userData));
          }
        } catch (err) {
          console.warn("Session validation failed or expired:", err?.message);
          if (isMounted) {
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            localStorage.removeItem(AUTH_STORAGE_KEY);
            setUser(null);
            setToken(null);
          }
        }
      } else {
        // If no token exists, any stored user is unauthenticated
        localStorage.removeItem(AUTH_STORAGE_KEY);
        setUser(null);
        setToken(null);
      }
      if (isMounted) {
        setIsLoading(false);
      }
    };

    initAuth();
    return () => {
      isMounted = false;
    };
  }, []);

  const saveAuthSession = (userData, accessToken) => {
    if (accessToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
      setToken(accessToken);
    }
    if (userData) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(userData));
      setUser(userData);
    }
  };

  const login = async (credentials) => {
    if (credentials?.email && credentials?.password) {
      const response = await authService.login({
        email: credentials.email,
        password: credentials.password,
      });

      const responseData = response?.data || response;
      const loggedInUser = responseData?.user || responseData;
      const accessToken = responseData?.accessToken;

      saveAuthSession(loggedInUser, accessToken);
      return responseData;
    }

    saveAuthSession(credentials?.user || credentials, credentials?.accessToken || token);
    return credentials;
  };

  const register = async (registerData) => {
    const response = await authService.register(registerData);
    const responseData = response?.data || response;
    const registeredUser = responseData?.user || responseData;
    const accessToken = responseData?.accessToken;

    saveAuthSession(registeredUser, accessToken);
    return responseData;
  };

  const updateUser = async (updatedData) => {
    if (!user) return null;

    const response = await userService.updateProfile(updatedData.profile || updatedData);
    const responseData = response?.data || response;
    const returnedProfile =
      responseData?.profile ||
      responseData?.data?.profile ||
      updatedData.profile ||
      updatedData ||
      {};
    const returnedUser =
      responseData?.user ||
      responseData?.profile ||
      responseData ||
      {};
    const updatedUser = {
      ...user,
      ...returnedUser,
      profile: {
        ...(user.profile || {}),
        ...returnedProfile,
      },
    };
    saveAuthSession(updatedUser, token);
    return updatedUser;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.warn("Backend logout request failed or network error:", err?.message);
    } finally {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setUser(null);
      setToken(null);
    }
  };

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isAdmin: Boolean(user?.role === "admin" || user?.role === "super_admin"),
      isLoading,
      login,
      register,
      updateUser,
      logout,
    }),
    [user, token, isLoading]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return context;
}
