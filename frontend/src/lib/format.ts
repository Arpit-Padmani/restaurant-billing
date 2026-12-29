/** All money in the app is integer paise. These only format for display. */
export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const rupeesShort = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
export const toPaise = (rupeesValue: string | number) => Math.round((Number(rupeesValue) || 0) * 100);
export const fromPaise = (paise: number) => String(paise / 100);

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
export const fmtDateShort = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
export const fmtDateTime = (iso: string) => `${new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}, ${new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
export const fmtDateTimeLong = (iso: string) => `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
/** yyyy-mm-dd in local time (what <input type="date"> uses). */
export const dayKey = (d: Date | string) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
export const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));

export const digits = (s: string) => s.replace(/\D/g, "");
export const fmtPhone = (s: string) => { const d = digits(s).slice(-10); return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : s; };
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join("").toUpperCase();
