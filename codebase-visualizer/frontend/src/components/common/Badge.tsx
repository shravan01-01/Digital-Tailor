import type { ReactNode } from "react";

export type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger" | "outline";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "border-border-strong bg-surface-raised text-text-secondary",
  accent: "border-border-strong bg-accent-soft text-accent-strong",
  success: "border-border-strong bg-success-soft text-success",
  warning: "border-border-strong bg-warning-soft text-warning",
  danger: "border-border-strong bg-danger-soft text-danger",
  outline: "border-border bg-transparent text-text-muted",
};

type BadgeProps = {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
};

export function Badge({ children, variant = "neutral", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
