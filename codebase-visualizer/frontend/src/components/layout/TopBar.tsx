import { Braces, HardDrive } from "lucide-react";

import { Badge } from "../common/Badge";
import { HealthIndicator } from "../health/HealthIndicator";
import { ThemeToggle } from "../theme/ThemeToggle";

export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-accent-soft text-accent-strong shadow-sm">
          <Braces size={17} strokeWidth={1.8} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-text-primary">
              Digital Tailor · Code Atlas
            </h1>
            <Badge variant="outline">Local 3D</Badge>
          </div>
          <p className="hidden text-[11px] text-text-muted sm:block">
            Direct source parsing · no GitHub · no cloning
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="hidden items-center gap-1.5 rounded-md border border-border bg-surface-inset px-2 py-1 text-[11px] text-text-muted lg:flex">
          <HardDrive size={12} aria-hidden="true" />
          <span>Local checkout</span>
        </div>
        <HealthIndicator />
        <ThemeToggle />
      </div>
    </header>
  );
}
