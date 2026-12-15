import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

interface User {
  _id: string;
  name: string;
  email: string;
  department: string;
  employeeId: string;
  role?: string;
}

interface AuthContextType {
  user: User | null | undefined; // undefined = loading
  token: string | null;
  login: (email: string, code: string) => Promise<User>;
  requestOtp: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  isAdmin: boolean;
  canAccessDepartment: (dept: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const TOKEN_KEY = "nso_session_token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_KEY)
  );

  const user = useQuery(
    api.auth.getCurrentUser,
    token ? { token } : "skip"
  );

  const requestOtpMut = useMutation(api.auth.requestOtp);
  const verifyOtpMut = useMutation(api.auth.verifyOtp);
  const logoutMut = useMutation(api.auth.logout);

  // If session is invalid, clean up
  useEffect(() => {
    if (token && user === null) {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  }, [token, user]);

  const requestOtp = async (email: string) => {
    await requestOtpMut({ email });
  };

  const login = async (email: string, code: string): Promise<User> => {
    const result = await verifyOtpMut({ email, code });
    if (!result.success) {
      throw new Error("Invalid or expired code. Please try again or request a new one.");
    }
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    return result.employee as User;
  };

  const logout = async () => {
    // Drop the token locally first so no live query keeps using a session
    // that is about to be deleted on the server.
    const old = token;
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    if (old) {
      await logoutMut({ token: old });
    }
  };

  const isAdmin = user?.department === "Admin";

  const canAccessDepartment = (dept: string) => {
    if (!user) return false;
    if (user.department === "Admin") return true;
    return user.department === dept;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        requestOtp,
        logout,
        isAdmin,
        canAccessDepartment,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
