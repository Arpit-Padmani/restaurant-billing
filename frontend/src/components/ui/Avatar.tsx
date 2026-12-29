import { initials } from "../../lib/format";

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return <span style={{ width: size, height: size }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-secondary-container font-label text-label-md text-on-secondary-container" aria-hidden="true">{initials(name)}</span>;
}
