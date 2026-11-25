import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
  compact?: boolean;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex h-full flex-col items-center justify-center text-center ${
        compact ? "gap-2 px-4 py-8" : "gap-3 px-6 py-10"
      }`}
    >
      <div className="flex size-11 items-center justify-center rounded-xl border border-border-strong bg-surface-raised text-text-muted">
        <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
      </div>
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium text-text-primary">{title}</p>
        <p className="text-xs leading-relaxed text-text-muted">{description}</p>
      </div>
      {children}
    </div>
  );
}
