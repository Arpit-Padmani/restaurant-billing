import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "billed" | "ghost" | "danger" | "outline";
type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  variant?: Variant; icon?: string; iconRight?: string; full?: boolean; size?: "sm" | "md" | "lg"; loading?: boolean; className?: string; children?: ReactNode;
};

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary border-primary hover:bg-primary-container hover:border-primary-container",
  secondary: "bg-surface-lowest text-on-surface border-outline-variant hover:border-primary",
  billed: "bg-status-billed text-on-status-billed border-status-billed hover:opacity-90",
  danger: "bg-error text-on-error border-error hover:opacity-90",
  outline: "bg-surface-lowest text-primary border-primary hover:bg-primary hover:text-on-primary",
  ghost: "bg-transparent text-on-surface border-transparent hover:bg-surface-container",
};

export function Button({ variant = "primary", icon, iconRight, full, size = "md", loading, disabled, className = "", children, type = "button", ...rest }: Props) {
  return <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}
    className={`inline-flex items-center justify-center gap-gutter-sm rounded-control border-[1.5px] px-gutter-lg font-label text-label-lg transition-colors duration-100 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50 ${size === "lg" ? "min-h-12" : size === "sm" ? "min-h-9 px-gutter-md text-label-md" : "min-h-11"} ${full ? "w-full" : ""} ${variants[variant]} ${className}`}>
    {loading ? <Spinner size={size === "sm" ? 14 : 16} /> : icon && <Icon name={icon} />}{children}{!loading && iconRight && <Icon name={iconRight} />}
  </button>;
}

export function IconButton({ icon, label, className = "", ...rest }: { icon: string; label: string; className?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  return <button type="button" aria-label={label} title={label} {...rest}
    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border-[1.5px] border-outline-variant text-on-surface-variant transition-colors duration-100 hover:border-primary hover:text-on-surface ${className}`}>
    <Icon name={icon} size={18} />
  </button>;
}
