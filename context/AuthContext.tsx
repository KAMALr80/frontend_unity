"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import api from "@/lib/axios";

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  /** The customer's state in the ERP (its state taxes go by it); null when the ERP has none. */
  state?: string | null;
  approval_status: "pending" | "approved" | "rejected";
  erp_contact_id?: number | null;
  orders_count?: number;
  prices_visible?: boolean;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isApproved: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const COOKIE_AUTH_ENABLED = process.env.NEXT_PUBLIC_COOKIE_AUTH === "true";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const sessionChecked = useRef(false);

  useEffect(() => {
    const handleExpiredSession = () => {
      setToken(null);
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener("auth:expired", handleExpiredSession);
    return () => window.removeEventListener("auth:expired", handleExpiredSession);
  }, [queryClient]);

  // On mount: validate stored token by fetching current user.
  // React StrictMode (development) replays mount effects; the stored session only needs validating once.
  useEffect(() => {
    if (sessionChecked.current) return;
    sessionChecked.current = true;
    const stored = localStorage.getItem("auth_token");
    if (!stored && !COOKIE_AUTH_ENABLED) {
      queueMicrotask(() => setIsLoading(false));
      return;
    }
    api
      .get<User>("/users/me")
      .then((res) => {
        setToken(stored);
        setUser(res.data);
      })
      .catch(() => {
        localStorage.removeItem("auth_token");
        setToken(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  // Follow sign-in and sign-out in other tabs of this browser (client report #17). A tab that stayed a
  // guest while another tab signed in kept saving its old guest cart, which was then merged a second time
  // (doubled quantities) and items added there never reached the account. Token refreshes for the same
  // account only update the token.
  const userIdRef = useRef<number | null>(null);
  useEffect(() => {
    userIdRef.current = user?.id ?? null;
  }, [user]);
  useEffect(() => {
    if (COOKIE_AUTH_ENABLED) return; // cookie sessions keep no token in localStorage to watch
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "auth_token" && event.key !== null) return; // null: storage cleared
      const stored = localStorage.getItem("auth_token");
      if (!stored) {
        if (userIdRef.current === null) return;
        setToken(null);
        setUser(null);
        queryClient.clear();
        return;
      }
      api
        .get<User>("/users/me")
        .then((res) => {
          if (localStorage.getItem("auth_token") !== stored) return; // superseded meanwhile
          if (res.data.id !== userIdRef.current) queryClient.clear();
          setToken(stored);
          setUser(res.data);
        })
        .catch(() => undefined); // the other tab's token is invalid: stay as we are
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<{
      access_token?: string;
      user: User;
    }>("/auth/login", { email, password });
    const { access_token, user: userData } = res.data;
    queryClient.clear();
    if (access_token && !COOKIE_AUTH_ENABLED) localStorage.setItem("auth_token", access_token);
    setToken(access_token ?? null);
    setUser(userData);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: ["product"] }),
    ]);
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore errors — clear local state regardless
    }
    localStorage.removeItem("auth_token");
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const updateUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        isApproved: user?.approval_status === "approved",
        login,
        logout,
        updateUser,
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
