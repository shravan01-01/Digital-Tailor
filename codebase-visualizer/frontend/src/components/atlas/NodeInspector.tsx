import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Braces,
  Check,
  CircleAlert,
  Code2,
  Copy,
  Database,
  FileCode2,
  Folder,
  LoaderCircle,
  MousePointerClick,
  Network,
  PanelRight,
  Waypoints,
} from "lucide-react";
import { useMemo, useState } from "react";

import { useSourceFile } from "../../features/codebase/useCodebase";
import type {
  GraphEdge,
  GraphNode,
  LocalGraphResponse,
} from "../../features/codebase/types";
import { formatBytes, formatCount } from "../../lib/format";
import { Badge } from "../common/Badge";
import { EmptyState } from "../common/EmptyState";
import { Panel } from "../common/Panel";

type InspectorTab = "details" | "source";

type NodeInspectorProps = {
  graph: LocalGraphResponse | null;
  selectedNode: GraphNode | null;
  isLoading: boolean;
  error: string | null;
  onSelect: (nodeId: string) => void;
};

function NodeIcon({ node, size = 14 }: { node: GraphNode; size?: number }) {
  if (node.kind === "project") {
    return <Boxes size={size} aria-hidden="true" />;
  }
  if (node.kind === "folder") {
    return <Folder size={size} aria-hidden="true" />;
  }
  if (node.symbol_kind === "route") {
    return <Waypoints size={size} aria-hidden="true" />;
  }
  if (node.symbol_kind === "table") {
    return <Database size={size} aria-hidden="true" />;
  }
  if (node.kind === "symbol") {
    return <Braces size={size} aria-hidden="true" />;
  }
  return <FileCode2 size={size} aria-hidden="true" />;
}

function nodeLabel(node: GraphNode): string {
  return node.kind === "symbol" ? (node.symbol_kind ?? "symbol") : node.kind;
}

function relationshipTarget(edge: GraphEdge, selectedId: string): string {
  return edge.source === selectedId ? edge.target : edge.source;
}

function edgeDescription(edge: GraphEdge): string {
  const specifier = edge.metadata.specifier;
  if (typeof specifier === "string" && specifier) {
    return specifier;
  }
  return edge.kind;
}

function SourceView({ node }: { node: GraphNode }) {
  const sourceQuery = useSourceFile(node.kind === "file" || node.kind === "symbol" ? node.path : null);
  const [copied, setCopied] = useState(false);

  if (sourceQuery.isPending) {
    return (
      <EmptyState
        icon={LoaderCircle}
        title="Loading source"
        description={`Reading ${node.path} from the local checkout.`}
        compact
      />
    );
  }
  if (sourceQuery.isError) {
    return (
      <EmptyState
        icon={CircleAlert}
        title="Source unavailable"
        description={sourceQuery.error instanceof Error ? sourceQuery.error.message : "The file could not be read."}
        compact
      />
    );
  }

  const source = sourceQuery.data;
  if (!source) {
    return null;
  }
  const lines = source.content.split("\n");
  const start = node.kind === "symbol" ? (node.start_line ?? 1) : null;
  const end = node.kind === "symbol" ? (node.end_line ?? start) : null;
  const displayed = lines.slice(0, 2_500);

  async function copySource() {
    if (!source) {
      return;
    }
    await navigator.clipboard?.writeText(source.content);
    setCopied(true);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="truncate font-mono text-[10px] text-text-muted">{source.path}</span>
        <button
          type="button"
          onClick={copySource}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-surface-raised px-2 py-1 text-[10px] text-text-secondary transition hover:text-text-primary"
        >
          {copied ? <Check size={11} aria-hidden="true" /> : <Copy size={11} aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-surface-inset">
        <div className="min-w-max py-2 font-mono text-[10px] leading-5">
          {displayed.map((line, index) => {
            const lineNumber = index + 1;
            const highlighted = start != null && end != null && lineNumber >= start && lineNumber <= end;
            return (
              <div
                key={lineNumber}
                className={`flex ${highlighted ? "bg-accent-soft" : ""}`}
              >
                <span className="w-10 shrink-0 pr-3 text-right text-text-muted select-none">
                  {lineNumber}
                </span>
                <span className="whitespace-pre pr-4 text-text-secondary">{line || " "}</span>
              </div>
            );
          })}
        </div>
        {source.truncated || lines.length > displayed.length ? (
          <p className="border-t border-border px-3 py-2 text-[10px] text-text-muted">
            Preview truncated at {displayed.length} lines.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function NodeInspector({
  graph,
  selectedNode,
  isLoading,
  error,
  onSelect,
}: NodeInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>("details");

  const nodeById = useMemo(
    () => new Map((graph?.nodes ?? []).map((node) => [node.id, node])),
    [graph],
  );
  const relationships = useMemo(() => {
    if (!graph || !selectedNode) {
      return { outgoing: [] as GraphEdge[], incoming: [] as GraphEdge[] };
    }
    return {
      outgoing: graph.edges.filter((edge) => edge.source === selectedNode.id),
      incoming: graph.edges.filter((edge) => edge.target === selectedNode.id),
    };
  }, [graph, selectedNode]);

  const childFileCount = useMemo(() => {
    if (!graph || !selectedNode || (selectedNode.kind !== "folder" && selectedNode.kind !== "project")) {
      return null;
    }
    const prefix = selectedNode.kind === "project" ? "" : `${selectedNode.path}/`;
    return graph.nodes.filter(
      (node) => node.kind === "file" && node.path.startsWith(prefix),
    ).length;
  }, [graph, selectedNode]);

  const canShowSource = selectedNode?.kind === "file" || selectedNode?.kind === "symbol";
  const sourcePath = selectedNode && canShowSource ? selectedNode.path : null;

  return (
    <Panel
      title="Inspector"
      icon={PanelRight}
      className="atlas-inspector"
      actions={
        selectedNode ? (
          <Badge variant="outline">{nodeLabel(selectedNode)}</Badge>
        ) : (
          <Badge variant="outline">read-only</Badge>
        )
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex border-b border-border px-2 pt-2">
          <button
            type="button"
            onClick={() => setTab("details")}
            className={`border-b-2 px-2.5 pb-2 text-[11px] font-medium ${
              tab === "details"
                ? "border-accent text-text-primary"
                : "border-transparent text-text-muted hover:text-text-secondary"
            }`}
          >
            Details
          </button>
          <button
            type="button"
            onClick={() => setTab("source")}
            disabled={!canShowSource}
            className={`border-b-2 px-2.5 pb-2 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
              tab === "source"
                ? "border-accent text-text-primary"
                : "border-transparent text-text-muted hover:text-text-secondary"
            }`}
          >
            Source
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {isLoading ? (
            <EmptyState
              icon={LoaderCircle}
              title="Scanning source"
              description="Reading folders, files, and symbols from the local Digital Tailor checkout."
              compact
            />
          ) : error ? (
            <EmptyState
              icon={CircleAlert}
              title="Scan unavailable"
              description={error}
              compact
            >
              <Badge variant="danger">Local API error</Badge>
            </EmptyState>
          ) : !selectedNode ? (
            <EmptyState
              icon={MousePointerClick}
              title="Select a node"
              description="Choose a folder, file, component, route, or table from the 3D graph or the source explorer to inspect it."
              compact
            >
              {graph ? (
                <div className="flex flex-wrap justify-center gap-1.5">
                  <Badge variant="accent">{formatCount(graph.project.node_count)} nodes</Badge>
                  <Badge variant="outline">{formatCount(graph.project.edge_count)} edges</Badge>
                </div>
              ) : null}
            </EmptyState>
          ) : tab === "source" && canShowSource ? (
            <SourceView node={selectedNode} />
          ) : (
            <div className="space-y-4 p-3">
              <div className="flex items-start gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-accent-soft text-accent-strong">
                  <NodeIcon node={selectedNode} size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-text-primary">
                    {selectedNode.name}
                  </h3>
                  <p className="break-all font-mono text-[10px] leading-relaxed text-text-muted">
                    {selectedNode.path}
                    {selectedNode.start_line ? `:${selectedNode.start_line}` : ""}
                  </p>
                </div>
              </div>

              {selectedNode.signature ? (
                <div className="rounded-lg border border-border bg-surface-inset p-2.5">
                  <p className="mb-1 text-[9px] font-semibold tracking-[0.14em] text-text-muted uppercase">
                    Signature
                  </p>
                  <code className="block break-words text-[11px] leading-relaxed text-text-secondary">
                    {selectedNode.signature}
                  </code>
                </div>
              ) : null}

              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11px]">
                <dt className="text-text-muted">Type</dt>
                <dd className="text-right text-text-secondary">{nodeLabel(selectedNode)}</dd>
                {selectedNode.language ? (
                  <>
                    <dt className="text-text-muted">Language</dt>
                    <dd className="text-right text-text-secondary">{selectedNode.language}</dd>
                  </>
                ) : null}
                {selectedNode.kind === "file" ? (
                  <>
                    <dt className="text-text-muted">Size</dt>
                    <dd className="text-right text-text-secondary">
                      {formatBytes(selectedNode.size_bytes)}
                    </dd>
                    <dt className="text-text-muted">Lines</dt>
                    <dd className="text-right text-text-secondary">
                      {formatCount(selectedNode.line_count)}
                    </dd>
                    <dt className="text-text-muted">Symbols</dt>
                    <dd className="text-right text-text-secondary">
                      {formatCount(Number(selectedNode.metadata.symbol_count ?? 0))}
                    </dd>
                    <dt className="text-text-muted">Internal imports</dt>
                    <dd className="text-right text-text-secondary">
                      {formatCount(Number(selectedNode.metadata.internal_import_count ?? 0))}
                    </dd>
                  </>
                ) : null}
                {selectedNode.kind === "symbol" ? (
                  <>
                    <dt className="text-text-muted">Range</dt>
                    <dd className="text-right text-text-secondary">
                      {selectedNode.start_line}:{selectedNode.start_column} → {selectedNode.end_line}:
                      {selectedNode.end_column}
                    </dd>
                    <dt className="text-text-muted">Exported</dt>
                    <dd className="text-right text-text-secondary">
                      {selectedNode.metadata.exported ? "yes" : "no"}
                    </dd>
                  </>
                ) : null}
                {selectedNode.kind === "folder" || selectedNode.kind === "project" ? (
                  <>
                    <dt className="text-text-muted">Child entries</dt>
                    <dd className="text-right text-text-secondary">
                      {formatCount(Number(selectedNode.metadata.child_count ?? 0))}
                    </dd>
                    <dt className="text-text-muted">Files below</dt>
                    <dd className="text-right text-text-secondary">
                      {formatCount(childFileCount)}
                    </dd>
                  </>
                ) : null}
              </dl>

              {selectedNode.symbol_kind === "route" ? (
                <div className="rounded-lg border border-success/30 bg-success-soft p-2.5 text-[11px]">
                  <p className="font-semibold text-success">
                    {String(selectedNode.metadata.route_method ?? "ROUTE")}{" "}
                    {String(selectedNode.metadata.route_path ?? "")}
                  </p>
                  <p className="mt-1 text-text-muted">Express route registration found in source.</p>
                </div>
              ) : null}

              {selectedNode.symbol_kind === "table" ? (
                <div className="rounded-lg border border-warning/30 bg-warning-soft p-2.5 text-[11px]">
                  <p className="font-semibold text-warning">
                    {String(selectedNode.metadata.table_name ?? selectedNode.name)}
                  </p>
                  <p className="mt-1 text-text-muted">SQL table declaration found in a migration or seed.</p>
                </div>
              ) : null}

              {relationships.outgoing.length + relationships.incoming.length > 0 ? (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.14em] text-text-muted uppercase">
                    <Network size={11} aria-hidden="true" />
                    Relationships
                  </div>
                  <div className="space-y-1">
                    {[...relationships.incoming.map((edge) => ({ edge, direction: "in" as const })), ...relationships.outgoing.map((edge) => ({ edge, direction: "out" as const }))].slice(0, 18).map(({ edge, direction }) => {
                      const targetId = relationshipTarget(edge, selectedNode.id);
                      const target = nodeById.get(targetId);
                      return (
                        <button
                          key={`${edge.id}:${direction}`}
                          type="button"
                          onClick={() => target && onSelect(target.id)}
                          className="flex w-full items-center gap-2 rounded-md border border-border bg-surface-inset px-2 py-1.5 text-left text-[10px] transition hover:border-border-strong hover:bg-surface-raised"
                        >
                          {direction === "in" ? (
                            <ArrowDownLeft size={11} className="shrink-0 text-text-muted" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight size={11} className="shrink-0 text-text-muted" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-text-secondary">
                              {target?.name ?? targetId}
                            </span>
                            <span className="block truncate text-text-muted">
                              {edge.kind} · {edgeDescription(edge)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {relationships.outgoing.length + relationships.incoming.length > 18 ? (
                    <p className="mt-1.5 text-[10px] text-text-muted">
                      Showing 18 of {relationships.outgoing.length + relationships.incoming.length} relationships.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {sourcePath ? (
                <button
                  type="button"
                  onClick={() => setTab("source")}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent-strong hover:text-accent"
                >
                  <Code2 size={12} aria-hidden="true" />
                  Open source
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
