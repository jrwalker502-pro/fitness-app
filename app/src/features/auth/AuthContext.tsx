import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { cloudConfigured, supabase } from "../../lib/supabase";

interface AuthState {
  /** Supabase env vars present at build time. */
  cloudConfigured: boolean;
  /** Current session (null = signed out or cloud not configured). */
  session: Session | null;
  /** True while the initial session restore is in flight. */
  loading: boolean;
  /** User chose "use without account" this visit. */
  skipped: boolean;
  setSkipped: (v: boolean) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(cloudConfigured);
  const [skipped, setSkipped] = useState(
    () => sessionStorage.getItem("fitness-app:skip-auth") === "1",
  );

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      cloudConfigured,
      session,
      loading,
      skipped,
      setSkipped: (v: boolean) => {
        sessionStorage.setItem("fitness-app:skip-auth", v ? "1" : "0");
        setSkipped(v);
      },
      signOut: async () => {
        await supabase?.auth.signOut();
      },
    }),
    [session, loading, skipped],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
