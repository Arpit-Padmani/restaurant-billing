import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../data/AppData";
import { navFor, titleFor } from "../navigation";
import { PageTitleProvider } from "./layout/PageTitle";
import { Sidebar } from "./layout/Sidebar";
import { Spinner } from "./ui/Spinner";
import { TopBar } from "./layout/TopBar";

export function AppShell() {
  const { user, logout } = useAuth();
  const { state, loading, error, reload } = useAppData();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  if (!user) return null;
  return <PageTitleProvider><div className="flex min-h-screen bg-background text-on-background">
    <Sidebar items={navFor(user.role)} user={user} tagline={(state.settings.branch || state.settings.name).split("·")[0].trim()} open={menuOpen} onClose={() => setMenuOpen(false)} onLogout={() => { logout(); navigate("/login"); }} />
    <div className="flex min-w-0 flex-1 flex-col">
      <TopBar title={titleFor(pathname)} onMenu={() => setMenuOpen(true)} />
      <main className="flex flex-1 flex-col gap-gutter-xl p-gutter-xl print:p-0">{error ? <div role="alert" className="rounded-card border-[1.5px] border-error bg-error-container p-gutter-lg font-body text-body-md text-on-error-container">{error} <button type="button" className="font-semibold underline" onClick={() => void reload()}>Try again</button></div>
        : loading ? <div className="flex flex-1 flex-col items-center justify-center gap-gutter-md py-section text-on-surface-variant" role="status"><Spinner size={28} className="text-primary" /><p className="font-body text-body-md">Loading workspace…</p></div> : <Outlet />}</main>
    </div>
  </div></PageTitleProvider>;
}
