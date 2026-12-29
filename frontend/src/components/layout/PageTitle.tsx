import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const Ctx = createContext<{ title: string | null; setTitle: (t: string | null) => void }>({ title: null, setTitle: () => {} });
export function PageTitleProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<string | null>(null);
  return <Ctx.Provider value={{ title, setTitle }}>{children}</Ctx.Provider>;
}
export const usePageTitleValue = () => useContext(Ctx).title;
/** Lets a page replace the TopBar title (e.g. with a customer's name). Resets when the page unmounts. */
export function usePageTitle(title: string | null) {
  const { setTitle } = useContext(Ctx);
  useEffect(() => { setTitle(title); return () => setTitle(null); }, [title, setTitle]);
}
