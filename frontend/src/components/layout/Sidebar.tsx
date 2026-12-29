import { Link, useLocation } from "react-router-dom";
import { BrandMark } from "../ui/BrandMark";
import { Icon } from "../ui/Icon";
import { matchNav, type NavItem } from "../../navigation";
import { initials } from "../../lib/format";

type Props = { items: NavItem[]; user: { name: string; role: string }; onLogout: () => void; open: boolean; onClose: () => void; tagline?: string };

/** Reusable app sidebar: fixed on desktop, slide-over drawer below lg. Driven entirely by props. */
export function Sidebar({ items, user, onLogout, open, onClose, tagline }: Props) {
  const current = matchNav(useLocation().pathname);
  const body = <>
    <div className="flex flex-col gap-gutter-xl">
      <div className="px-gutter-sm"><BrandMark tagline={tagline} /></div>
      <nav aria-label="Primary" className="flex flex-col gap-gutter-xs">
        {items.map(i => { const active = current?.path === i.path; return <Link key={i.path} to={i.path} onClick={onClose} aria-current={active ? "page" : undefined}
          className={`flex min-h-11 items-center gap-gutter-md rounded-control px-gutter-md font-label text-label-lg transition-colors duration-100 ${active ? "bg-primary text-on-primary" : "text-on-surface hover:bg-surface-container"}`}>
          <Icon name={i.icon} />{i.label}</Link>; })}
      </nav>
    </div>
    <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-lg">
      <div className="flex min-w-0 items-center gap-gutter-sm">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-variant font-label text-label-md text-on-surface-variant">{initials(user.name)}</div>
        <div className="min-w-0"><p className="truncate font-label text-label-md text-on-surface">{user.name}</p><p className="font-label text-label-sm capitalize text-on-surface-variant">{user.role}</p></div>
      </div>
      <button type="button" onClick={onLogout} aria-label="Sign out" title="Sign out" className="inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant hover:bg-surface-container hover:text-on-surface"><Icon name="logout" /></button>
    </div>
  </>;
  const panel = "flex w-60 shrink-0 flex-col justify-between border-r-[1.5px] border-outline-variant bg-surface-low p-gutter-lg";
  return <>
    <aside className={`sticky top-0 hidden h-screen lg:flex print:!hidden ${panel}`}>{body}</aside>
    {open && <div className="fixed inset-0 z-40 lg:hidden print:hidden" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="absolute inset-0 bg-on-background/40" aria-hidden="true" />
      <aside className={`relative h-full ${panel}`}>{body}</aside>
    </div>}
  </>;
}
