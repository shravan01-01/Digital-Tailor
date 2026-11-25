import { HardDrive, Network } from "lucide-react";

import type { LocalGraphResponse } from "../../features/codebase/types";
import { useHealth } from "../../features/health/useHealth";
import { appConfig } from "../../lib/config";
import { formatCount } from "../../lib/format";

type StatusBarProps = {
  graph: LocalGraphResponse | null;
};

export function StatusBar({ graph }: StatusBarProps) {
  const { data, isError, isPending } = useHealth();

  const apiState = isPending
    ? "checking"
    : isError
      ? "offline"
      : data?.status === "ok"
        ? "online"
        : "degraded";
  const apiDot =
    apiState === "online"
      ? "bg-success"
      : apiState === "degraded"
        ? "bg-warning"
        : apiState === "offline"
          ? "bg-danger"
          : "bg-text-muted";

  return (
    <footer className="flex h-8 shrink-0 items-center justify-between gap-3 border-t border-border bg-surface px-4 text-[11px] text-text-muted">
      <div className="flex min-w-0 items-center gap-3">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className={`size-1.5 rounded-full ${apiDot}`} aria-hidden="true" />
          API {apiState}
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap sm:inline-flex">
          <HardDrive size={11} aria-hidden="true" />
          local source
        </span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap lg:inline-flex">
          <Network size={11} aria-hidden="true" />
          {graph
            ? `${formatCount(graph.project.node_count)} nodes · ${formatCount(
                graph.project.edge_count,
              )} edges`
            : "graph waiting"}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <span className="hidden whitespace-nowrap md:inline">
          {graph ? `${formatCount(graph.project.symbol_count)} parsed symbols` : "no scan yet"}
        </span>
        <span className="truncate font-mono text-[10px]">{appConfig.apiBaseUrl}</span>
      </div>
    </footer>
  );
}
