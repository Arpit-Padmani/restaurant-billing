import type { ReactNode } from "react";

/** The standard bordered card surface. */
export function Panel({ children, className = "", as: Tag = "section" }: { children: ReactNode; className?: string; as?: "section" | "div" | "aside" | "article" }) {
  return <Tag className={`rounded-card border-[1.5px] border-outline-variant bg-surface-lowest ${className}`}>{children}</Tag>;
}

export function PanelHeader({ title, subtitle, action, className = "" }: { title: string; subtitle?: string; action?: ReactNode; className?: string }) {
  return <div className={`flex flex-wrap items-center justify-between gap-gutter-md ${className}`}>
    <div><h2 className="font-headline text-title-lg text-on-surface">{title}</h2>{subtitle && <p className="font-body text-body-md text-on-surface-variant">{subtitle}</p>}</div>
    {action}
  </div>;
}
