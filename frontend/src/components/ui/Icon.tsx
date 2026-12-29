/** Material Symbols icon. Usage: <Icon name="add" /> */
export function Icon({ name, size = 20, className = "" }: { name: string; size?: number; className?: string }) {
  return <span aria-hidden="true" style={{ fontSize: size, width: size, height: size }}
    className={`material-symbols-outlined inline-block shrink-0 select-none overflow-hidden leading-none ${className}`}>{name}</span>;
}
