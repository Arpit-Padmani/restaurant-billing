import { Icon } from "./Icon";

/** Error banner. Pass onDismiss to show the close button. */
export function Alert({ title, children, onDismiss }: { title: string; children?: React.ReactNode; onDismiss?: () => void }) {
  return <div role="alert" className="flex items-start gap-gutter-md rounded-control border-[1.5px] border-error bg-error-container p-gutter-md text-on-error-container">
    <Icon name="error" className="mt-0.5" />
    <div className="flex-1"><p className="font-label text-label-md">{title}</p>{children && <p className="font-body text-body-md">{children}</p>}</div>
    {onDismiss && <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-1 hover:bg-error/10"><Icon name="close" size={18} /></button>}
  </div>;
}
