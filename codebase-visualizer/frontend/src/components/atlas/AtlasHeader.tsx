import {
  Boxes,
  Clock3,
  FolderTree,
  HardDrive,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

import type { LocalGraphResponse } from "../../features/codebase/types";
import { formatBytes, formatCount } from "../../lib/format";
import { Badge } from "../common/Badge";

type AtlasHeaderProps = {
  graph: LocalGraphResponse | null;
  isRefreshing: boolean;
};

function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <div className="min-w-[84px] rounded-lg border border-border bg-surface-inset px-2.5 py-2">
      <p className="text-[9px] font-semibold tracking-[0.14em] text-text-muted uppercase">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-text-primary">{value}</p>
      {detail ? <p className="truncate text-[9px] text-text-muted">{detail}</p> : null}
    </div>
  );
}

export function AtlasHeader({ graph, isRefreshing }: AtlasHeaderProps) {
  const project = graph?.project;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 shadow-panel lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border-strong bg-accent-soft text-accent-strong">
          <Boxes size={20} strokeWidth={1.7} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold tracking-tight text-text-primary">
              {project?.name ?? "Digital Tailor"}
            </h2>
            <Badge variant="accent">
              <Sparkles size={9} aria-hidden="true" />
              3D atlas
            </Badge>
            <Badge variant="success">local only</Badge>
            <Badge variant="outline">no clone</Badge>
            {isRefreshing ? (
              <Badge variant="warning">
                <LoaderCircle size={9} className="animate-spin" aria-hidden="true" />
                scanning
              </Badge>
            ) : null}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <HardDrive size={11} aria-hidden="true" />
              <span className="max-w-[420px] truncate font-mono text-[10px]">
                {project?.root_path ?? "Waiting for the local backend scan…"}
              </span>
            </span>
            {project ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <Clock3 size={11} aria-hidden="true" />
                  {project.duration_ms} ms scan
                </span>
                <span className="inline-flex items-center gap-1">
                  <FolderTree size={11} aria-hidden="true" />
                  {formatBytes(project.total_bytes)}
                </span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat
          label="Files"
          value={project ? formatCount(project.file_count) : "—"}
          detail={project ? `${formatCount(project.folder_count)} folders` : undefined}
        />
        <Stat
          label="Symbols"
          value={project ? formatCount(project.symbol_count) : "—"}
          detail={project ? `${formatCount(project.total_lines)} lines` : undefined}
        />
        <Stat
          label="Graph"
          value={project ? formatCount(project.node_count) : "—"}
          detail={project ? `${formatCount(project.edge_count)} edges` : undefined}
        />
        <Stat
          label="Languages"
          value={graph ? formatCount(graph.languages.length) : "—"}
          detail={graph ? `${graph.languages[0]?.language ?? "—"} first` : undefined}
        />
      </div>
    </section>
  );
}
