type Tab<T extends string> = { value: T; label: string; count?: number };

export function FilterTabs<T extends string>({ tabs, value, onChange, label }: { tabs: Tab<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-gutter-sm">
    {tabs.map(t => { const active = t.value === value; return <button key={t.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(t.value)}
      className={`min-h-11 rounded-control border-[1.5px] px-gutter-lg font-label text-label-lg transition-colors duration-100 ${active ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-lowest text-on-surface hover:border-primary"}`}>
      {t.label}{t.count !== undefined && ` (${t.count})`}</button>; })}
  </div>;
}
