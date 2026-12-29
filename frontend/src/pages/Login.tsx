import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { homeFor } from "../navigation";
import { BrandMark } from "../components/ui/BrandMark";
import { Button } from "../components/ui/Button";
import { InputField } from "../components/ui/InputField";
import { Alert } from "../components/ui/Alert";

export function Login() {
  const { user, login, loading } = useAuth();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.trim().length < 4) return setError(true);
    setError(false);
    try { await login(email.trim(), password); } catch { setError(true); }
    // on success `user` is set and the redirect above takes the person to their role's start screen
  };

  return <div className="flex min-h-screen flex-col justify-between gap-gutter-xl bg-background p-gutter-xl text-on-background">
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between py-gutter-sm">
      <BrandMark size="lg" tagline="Billing & Kitchen POS" />
      <span className="hidden font-mono text-mono-sm text-on-surface-variant sm:inline">Bengaluru · Main Branch</span>
    </header>

    <main className="flex flex-1 items-center justify-center">
      <section className="flex w-full max-w-md flex-col gap-gutter-xl rounded-card border-[1.5px] border-outline-variant bg-surface-lowest p-section">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Staff sign in</h1>
          <p className="font-body text-body-md text-on-surface-variant">Enter your restaurant credentials to open your shift workspace.</p>
        </div>
        {error && <Alert title="Invalid email or password" onDismiss={() => setError(false)}>Check your credentials and try again, or contact Admin to reset access.</Alert>}
        <form onSubmit={submit} noValidate className="flex flex-col gap-gutter-lg">
          <InputField label="Staff email" icon="mail" type="email" inputMode="email" autoComplete="username" placeholder="name@mirchandmasala.in" value={email} onChange={e => setEmail(e.target.value)} />
          <InputField label="Password" hint="PIN or passphrase" icon="lock" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          <Button type="submit" size="lg" full iconRight="arrow_forward" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</Button>
        </form>
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant/60 pt-gutter-lg">
          <p className="font-label text-label-sm text-on-surface-variant">Role-based start screens</p>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {[["Waiter & Cashier", "Starts on Table View"], ["Kitchen Staff", "Starts on Kitchen Screen"]].map(([a, b]) =>
              <div key={a} className="rounded-sm border border-outline-variant/50 bg-surface-low p-gutter-sm"><p className="font-label text-label-md text-on-surface">{a}</p><p className="font-label text-label-sm text-on-surface-variant">{b}</p></div>)}
          </div>
        </div>
      </section>
    </main>

    <footer className="mx-auto w-full max-w-5xl py-gutter-sm text-center"><p className="font-label text-label-sm text-on-surface-variant">Need access? Contact Restaurant Admin to activate your staff account.</p></footer>
  </div>;
}
