import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, type User } from "../api/client";

type AuthContextValue = { user: User | null; loading: boolean; login: (email: string, password: string) => Promise<void>; logout: () => void };

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => JSON.parse(localStorage.getItem("billing_user") || "null"));
  const [loading, setLoading] = useState(false);
  useEffect(() => { if (!localStorage.getItem("billing_token")) setUser(null); }, []);
  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      localStorage.setItem("billing_token", data.access_token);
      localStorage.setItem("billing_user", JSON.stringify(data.user));
      setUser(data.user);
    } finally { setLoading(false); }
  };
  const logout = () => { localStorage.removeItem("billing_token"); localStorage.removeItem("billing_user"); setUser(null); };
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
