import type { ReactNode } from "react";

export type Tone = "free" | "occupied" | "billed" | "neutral" | "error" | "primary";
const tones: Record<Tone, string> = {
  free: "bg-status-free-bg text-on-status-free-bg",
  occupied: "bg-status-occupied-bg text-on-status-occupied-bg",
  billed: "bg-status-billed-bg text-on-status-billed-bg",
  neutral: "bg-surface-container text-on-surface-variant",
  error: "bg-error-container text-on-error-container",
  primary: "bg-secondary-container text-on-secondary-container",
};

/** Small rounded label. Always carries text, never colour alone. */
export function Pill({ tone = "neutral", children, mono, className = "" }: { tone?: Tone; children: ReactNode; mono?: boolean; className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 ${mono ? "font-mono text-mono-sm" : "font-label text-label-sm"} ${tones[tone]} ${className}`}>{children}</span>;
}
