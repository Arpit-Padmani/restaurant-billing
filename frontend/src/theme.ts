// Runtime theming. Everything reads CSS variables from index.css, so any of these can change live.
export type Mode = "light" | "dark" | "system";
const KEY = "theme-mode";
const ACCENT_KEY = "theme-accent";

const isDark = (m: Mode) => m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

export function applyMode(mode: Mode) {
  localStorage.setItem(KEY, mode);
  document.documentElement.classList.toggle("dark", isDark(mode));
}

/** Override the brand colour at runtime, e.g. setPrimary("#7c2d12"). Pass null to reset. */
export function setPrimary(hex: string | null) {
  const s = document.documentElement.style;
  const vars = ["--primary", "--primary-container", "--accent"];
  if (!hex) { vars.forEach((v) => s.removeProperty(v)); localStorage.removeItem(ACCENT_KEY); return; }
  vars.forEach((v) => s.setProperty(v, hex));
  localStorage.setItem(ACCENT_KEY, hex);
}

export function initTheme() {
  applyMode((localStorage.getItem(KEY) as Mode) || "light");
  const accent = localStorage.getItem(ACCENT_KEY);
  if (accent) setPrimary(accent);
}

export const currentMode = () => (localStorage.getItem(KEY) as Mode) || "light";
