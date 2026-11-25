import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type PanelProps = {
  title: string;
  icon: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
};

export function Panel({
  title,
  icon: Icon,
  actions,
  children,
  className = "",
  contentClassName = "",
}: PanelProps) {
  return (
    <section
      className={`flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-panel ${className}`}
    >
      <header className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
          <h2 className="truncate text-[11px] font-semibold tracking-[0.14em] text-text-secondary uppercase">
            {title}
          </h2>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1.5">{actions}</div> : null}
      </header>
      <div className={`min-h-0 flex-1 ${contentClassName}`}>{children}</div>
    </section>
  );
}
