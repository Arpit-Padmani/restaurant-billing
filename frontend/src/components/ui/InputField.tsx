import { useId, useState, type InputHTMLAttributes } from "react";
import { Icon } from "./Icon";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { label: string; icon?: string; hint?: string; error?: string; };

const field = "w-full min-h-12 rounded-control border-[1.5px] bg-surface-lowest font-body text-body-md text-on-surface placeholder:text-on-surface-variant/70 outline-none transition-colors duration-100 focus:border-primary focus:ring-1 focus:ring-primary";

export function InputField({ label, icon, hint, error, id, type, ...rest }: Props) {
  const auto = useId(); const fid = id ?? auto;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return <div className="flex flex-col gap-gutter-xs">
    <div className="flex items-center justify-between">
      <label htmlFor={fid} className="font-label text-label-md text-on-surface">{label}</label>
      {hint && <span className="font-label text-label-sm text-on-surface-variant">{hint}</span>}
    </div>
    <div className="relative flex items-center">
      {icon && <Icon name={icon} className="pointer-events-none absolute left-3 text-on-surface-variant" />}
      <input id={fid} type={isPassword && show ? "text" : type} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : undefined} {...rest}
        className={`${field} ${icon ? "pl-10" : "pl-gutter-md"} ${isPassword ? "pr-12" : "pr-gutter-md"} ${error ? "border-error" : "border-outline-variant"}`} />
      {isPassword && <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2 inline-flex h-9 w-9 items-center justify-center rounded-control text-on-surface-variant hover:text-on-surface"><Icon name={show ? "visibility_off" : "visibility"} /></button>}
    </div>
    {error && <p id={`${fid}-err`} className="font-label text-label-sm text-error">{error}</p>}
  </div>;
}

export function SelectField({ label, children, ...rest }: { label: string; children: React.ReactNode } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "className">) {
  const id = useId();
  return <div className="flex flex-col gap-gutter-xs">
    <label htmlFor={id} className="font-label text-label-md text-on-surface">{label}</label>
    <select id={id} {...rest} className={`${field} border-outline-variant px-gutter-md`}>{children}</select>
  </div>;
}

export function TextareaField({ label, error, id, ...rest }: { label: string; error?: string } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const auto = useId(); const fid = id ?? auto;
  return <div className="flex flex-col gap-gutter-xs">
    <label htmlFor={fid} className="font-label text-label-md text-on-surface">{label}</label>
    <textarea id={fid} rows={3} aria-invalid={!!error} {...rest}
      className={`rounded-control border-[1.5px] bg-surface-lowest p-gutter-md font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-1 focus:ring-primary ${error ? "border-error" : "border-outline-variant"}`} />
    {error && <p className="font-label text-label-sm text-error">{error}</p>}
  </div>;
}
