import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "../ui/Button";
import { usePageTitleValue } from "./PageTitle";

const SLOT_ID = "topbar-slot";

/** Top utility bar. Pages put their own content on the right with <TopBarSlot>. */
export function TopBar({ title, onMenu }: { title: string; onMenu: () => void }) {
  const override = usePageTitleValue();
  return <header className="sticky top-0 z-20 flex h-16 print:hidden items-center justify-between gap-gutter-md border-b-[1.5px] border-outline-variant bg-surface-lowest px-gutter-xl">
    <div className="flex items-center gap-gutter-md">
      <IconButton icon="menu" label="Toggle menu" onClick={onMenu} className="lg:hidden" />
      <h1 className="font-headline text-headline-md text-on-surface">{override ?? title}</h1>
    </div>
    <div id={SLOT_ID} className="flex items-center gap-gutter-sm" />
  </header>;
}

/** Render children into the TopBar's right-hand side from any page. */
export function TopBarSlot({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById(SLOT_ID)), []);
  return el ? createPortal(children, el) : null;
}
