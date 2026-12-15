import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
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
  login: (employeeId: string, email: string, password: string) => Promise<void>;
  activate: (inviteToken: string, employeeId: string, email: string, password: string) => Promise<void>;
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

  const loginAction = useAction(api.passwordAuth.login);
  const activateAction = useAction(api.passwordAuth.activate);
  const logoutMut = useMutation(api.auth.logout);

  // If session is invalid, clean up
  useEffect(() => {
    if (token && user === null) {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  }, [token, user]);

  const login = async (employeeId: string, email: string, password: string): Promise<void> => {
    const result = await loginAction({ employeeId, email, password });
    if (!result.success) {
      throw new Error(result.error);
    }
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
  };

  const activate = async (inviteToken: string, employeeId: string, email: string, password: string): Promise<void> => {
    const result = await activateAction({ inviteToken, employeeId, email, password });
    if (!result.success) {
      throw new Error(result.error);
    }
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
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
        activate,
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
