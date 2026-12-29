import { Icon } from "./Icon";

export const BRAND = { name: "Mirch & Masala", tagline: "POS · Bengaluru" };

export function BrandMark({ size = "md", tagline = BRAND.tagline }: { size?: "md" | "lg"; tagline?: string }) {
  const box = size === "lg" ? "h-10 w-10" : "h-9 w-9";
  return <div className="flex items-center gap-gutter-md">
    <div className={`${box} flex shrink-0 items-center justify-center rounded-control bg-primary text-on-primary`}><Icon name="restaurant" size={size === "lg" ? 22 : 20} /></div>
    <div><p className="font-headline text-title-md leading-tight text-on-surface">{BRAND.name}</p><p className="font-label text-label-sm text-on-surface-variant">{tagline}</p></div>
  </div>;
}
