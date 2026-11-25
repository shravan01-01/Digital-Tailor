import {
  CircleAlert,
  Crosshair,
  Database,
  Layers3,
  LoaderCircle,
  Network,
  Tags,
  Waypoints,
} from "lucide-react";

import type { LocalGraphResponse } from "../../features/codebase/types";
import { formatCount, formatDateTime } from "../../lib/format";
import { Badge } from "../common/Badge";
import { EmptyState } from "../common/EmptyState";
import { Panel } from "../common/Panel";
import { CodeGraph } from "./CodeGraph";

const toggleClass =
  "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium transition";
const activeToggleClass =
  "border-border-strong bg-accent-soft text-accent-strong";
const inactiveToggleClass =
  "border-border bg-transparent text-text-muted hover:border-border-strong hover:text-text-secondary";

type GraphPanelProps = {
  graph: LocalGraphResponse | null;
  selectedId: string | null;
  isLoading: boolean;
  error: string | null;
  showSymbols: boolean;
  showInfrastructure: boolean;
  showLabels: boolean;
  fitSignal: number;
  onToggleSymbols: () => void;
  onToggleInfrastructure: () => void;
  onToggleLabels: () => void;
  onFit: () => void;
  onSelect: (nodeId: string | null) => void;
};

export function GraphPanel({
  graph,
  selectedId,
  isLoading,
  error,
  showSymbols,
  showInfrastructure,
  showLabels,
  fitSignal,
  onToggleSymbols,
  onToggleInfrastructure,
  onToggleLabels,
  onFit,
  onSelect,
}: GraphPanelProps) {
  const symbolCount = graph?.nodes.filter((node) => node.kind === "symbol").length ?? 0;
  const routeTableCount =
    graph?.nodes.filter(
      (node) => node.symbol_kind === "route" || node.symbol_kind === "table",
    ).length ?? 0;

  return (
    <Panel
      title="3D Source Graph"
      icon={Network}
      className="atlas-graph"
      contentClassName="relative"
      actions={
        <>
          <button
            type="button"
            aria-pressed={showSymbols}
            onClick={onToggleSymbols}
            title="Show parsed components, functions, and classes"
            className={`${toggleClass} ${showSymbols ? activeToggleClass : inactiveToggleClass}`}
          >
            <Layers3 size={11} aria-hidden="true" />
            Symbols
          </button>
          <button
            type="button"
            aria-pressed={showInfrastructure}
            onClick={onToggleInfrastructure}
            title="Show Express routes and SQL tables"
            className={`${toggleClass} ${
              showInfrastructure ? activeToggleClass : inactiveToggleClass
            }`}
          >
            <Waypoints size={11} aria-hidden="true" />
            Routes
          </button>
          <button
            type="button"
            aria-pressed={showLabels}
            onClick={onToggleLabels}
            title="Show folder labels"
            className={`${toggleClass} ${showLabels ? activeToggleClass : inactiveToggleClass}`}
          >
            <Tags size={11} aria-hidden="true" />
            Labels
          </button>
          <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
          <button
            type="button"
            onClick={onFit}
            disabled={!graph}
            title="Fit graph to view"
            className="inline-flex size-7 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-raised hover:text-text-primary disabled:opacity-40"
          >
            <Crosshair size={13} aria-hidden="true" />
          </button>
        </>
      }
    >
      <div className="graph-canvas relative h-full min-h-[520px] overflow-hidden">
        {isLoading ? (
          <EmptyState
            icon={LoaderCircle}
            title="Scanning local source"
            description="Parsing the Digital Tailor checkout directly. No repository is cloned and no project code is executed."
          />
        ) : error ? (
          <EmptyState
            icon={CircleAlert}
            title="Local scan failed"
            description={error}
          >
            <Badge variant="danger">Local API error</Badge>
          </EmptyState>
        ) : graph ? (
          <>
            <CodeGraph
              nodes={graph.nodes}
              edges={graph.edges}
              selectedId={selectedId}
              showSymbols={showSymbols}
              showInfrastructure={showInfrastructure}
              showLabels={showLabels}
              fitSignal={fitSignal}
              onSelect={onSelect}
            />

            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="accent">{formatCount(graph.project.node_count)} nodes</Badge>
                <Badge variant="outline">{formatCount(graph.project.edge_count)} edges</Badge>
                <Badge variant="neutral">
                  <Database size={9} aria-hidden="true" />
                  {formatCount(graph.project.file_count)} files
                </Badge>
              </div>
              <div className="hidden items-center gap-1.5 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-[10px] text-text-muted backdrop-blur sm:flex">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                parsed locally · {graph.project.duration_ms} ms
              </div>
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-2 p-3">
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface/90 px-2.5 py-1.5 text-[10px] text-text-muted backdrop-blur">
                <LegendDot color="#ff70bf" label="Project" />
                <LegendDot color="#a78bfa" label="Folder" />
                <LegendDot color="#5eead4" label="File" />
                <LegendDot color="#f472b6" label="Component" />
                <LegendDot color="#a78bfa" label="Function" />
                <LegendDot color="#34d399" label="Route" />
                <LegendDot color="#fb923c" label="Table" />
              </div>
              <div className="hidden items-center gap-1.5 rounded-full border border-border bg-surface/90 px-2.5 py-1 text-[10px] text-text-muted backdrop-blur md:flex">
                <span>Drag to orbit</span>
                <span className="text-border-strong">·</span>
                <span>Scroll to zoom</span>
                <span className="text-border-strong">·</span>
                <span>Click to inspect</span>
              </div>
            </div>

            <div className="pointer-events-none absolute right-3 bottom-14 hidden flex-col items-end gap-1 text-[9px] text-text-muted xl:flex">
              <span>{symbolCount} parsed symbols</span>
              <span>{routeTableCount} routes + tables</span>
              <span>scanned {formatDateTime(graph.project.scanned_at)}</span>
            </div>
          </>
        ) : (
          <EmptyState
            icon={Network}
            title="No local graph yet"
            description="The backend will parse the configured Digital Tailor checkout and render its real source graph here."
          />
        )}
      </div>
    </Panel>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        className="size-1.5 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
