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
  /** Step 1: email a sign-in code. Always resolves; it never reveals whether the account exists. */
  requestCode: (employeeId: string, email: string) => Promise<void>;
  /** Step 2: check the code and sign in. Throws a generic error on failure. */
  verifyCode: (employeeId: string, email: string, code: string) => Promise<void>;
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

  const requestCodeMut = useMutation(api.loginCodes.requestCode);
  const verifyCodeMut = useMutation(api.loginCodes.verifyCode);
  const logoutMut = useMutation(api.auth.logout);

  // If session is invalid, clean up
  useEffect(() => {
    if (token && user === null) {
      localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    }
  }, [token, user]);

  const requestCode = async (employeeId: string, email: string): Promise<void> => {
    await requestCodeMut({ employeeId, email });
  };

  const verifyCode = async (employeeId: string, email: string, code: string): Promise<void> => {
    const result = await verifyCodeMut({ employeeId, email, code });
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
        requestCode,
        verifyCode,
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
