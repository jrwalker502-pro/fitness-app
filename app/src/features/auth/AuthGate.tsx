import { useState, type ReactNode } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./AuthContext";

/**
 * Blocks the app behind sign-in when cloud sync is configured.
 * - No Supabase env → renders the app directly (local-only mode).
 * - "Use without account" → local-only for this visit.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { cloudConfigured, session, loading, skipped, setSkipped } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (!cloudConfigured || session || skipped) return <>{children}</>;

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center text-zinc-500">
        Loading…
      </div>
    );
  }

  const submit = async () => {
    if (!supabase || !email.trim() || !password) return;
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (!data.session) {
          setNotice(
            "Check your email for a confirmation link, then come back and sign in.",
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-3xl bg-zinc-900 p-6 ring-1 ring-white/10">
        <div className="mb-5 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-2xl">
            💪
          </span>
          <h1 className="mt-3 text-lg font-bold text-white">Fitness</h1>
          <p className="text-xs text-zinc-500">
            Sign in so your PC and phone share the same data.
          </p>
        </div>

        <div className="space-y-2.5">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
          />
          <input
            type="password"
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit()}
            placeholder="Password"
            className="w-full rounded-xl border border-white/10 bg-zinc-800 px-3 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-emerald-400/50"
          />
          {notice && (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
              {notice}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || !email.trim() || !password}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-40"
          >
            {busy ? "…" : mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            className="text-emerald-400 hover:text-emerald-300"
          >
            {mode === "signin" ? "First time? Create account" : "Have an account? Sign in"}
          </button>
          <button
            type="button"
            onClick={() => setSkipped(true)}
            className="text-zinc-600 hover:text-zinc-400"
            title="Data stays on this device only"
          >
            Use without account
          </button>
        </div>
      </div>
    </div>
  );
}
