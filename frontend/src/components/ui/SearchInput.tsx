import { Icon } from "./Icon";

export function SearchInput({ value, onChange, placeholder, className = "max-w-md" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return <label className={`relative flex flex-1 items-center ${className}`}>
    <span className="sr-only">{placeholder}</span>
    <Icon name="search" className="pointer-events-none absolute left-3 text-on-surface-variant" />
    <input type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="min-h-11 w-full rounded-control border-[1.5px] border-outline-variant bg-surface-lowest pl-10 pr-gutter-md font-body text-body-md text-on-surface outline-none placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary" />
  </label>;
}
