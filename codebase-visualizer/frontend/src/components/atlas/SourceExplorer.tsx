import {
  Boxes,
  Braces,
  ChevronRight,
  CircleAlert,
  Code2,
  Database,
  FileCode2,
  Folder,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  Search,
  Waypoints,
} from "lucide-react";
import { useMemo, useState } from "react";

import { nodeMatches } from "../../features/codebase/graph";
import { ancestorFolderIds, buildFileTree, type NodeTree } from "../../features/codebase/tree";
import type { GraphNode, LanguageStat, LocalGraphResponse } from "../../features/codebase/types";
import { formatCount } from "../../lib/format";
import { Badge } from "../common/Badge";
import { EmptyState } from "../common/EmptyState";
import { Panel } from "../common/Panel";

const LANGUAGE_COLORS: Record<string, string> = {
  JavaScript: "#facc15",
  JSX: "#f472b6",
  TypeScript: "#38bdf8",
  TSX: "#22d3ee",
  CSS: "#a78bfa",
  SQL: "#fb923c",
  JSON: "#94a3b8",
  Markdown: "#c084fc",
  HTML: "#fb7185",
};

type SourceExplorerProps = {
  graph: LocalGraphResponse | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  selectedId: string | null;
  onSelect: (nodeId: string | null) => void;
  onRefresh: () => void;
};

function iconForNode(node: GraphNode, expanded: boolean) {
  if (node.kind === "project") {
    return <Boxes size={13} aria-hidden="true" />;
  }
  if (node.kind === "folder") {
    return expanded ? (
      <FolderOpen size={13} aria-hidden="true" />
    ) : (
      <Folder size={13} aria-hidden="true" />
    );
  }
  if (node.symbol_kind === "route") {
    return <Waypoints size={13} aria-hidden="true" />;
  }
  if (node.symbol_kind === "table") {
    return <Database size={13} aria-hidden="true" />;
  }
  if (node.kind === "symbol") {
    return <Braces size={13} aria-hidden="true" />;
  }
  return <FileCode2 size={13} aria-hidden="true" />;
}

function nodeAccent(node: GraphNode): string {
  if (node.kind === "project") {
    return "text-[#ff9bd2]";
  }
  if (node.kind === "folder") {
    return "text-[#b9a2ff]";
  }
  if (node.symbol_kind === "route") {
    return "text-[#6ee7b7]";
  }
  if (node.symbol_kind === "table") {
    return "text-[#fdba74]";
  }
  if (node.kind === "symbol") {
    return "text-[#e9d5ff]";
  }
  return "text-[#99f6e4]";
}

function TreeRow({
  item,
  depth,
  expanded,
  selectedId,
  onToggle,
  onSelect,
}: {
  item: NodeTree;
  depth: number;
  expanded: Set<string>;
  selectedId: string | null;
  onToggle: (nodeId: string) => void;
  onSelect: (nodeId: string) => void;
}) {
  const { node } = item;
  const isFolder = node.kind === "folder" || node.kind === "project";
  const isOpen = expanded.has(node.id);
  const isSelected = selectedId === node.id;
  const childCount = Number(node.metadata.child_count ?? item.children.length);

  return (
    <div>
      <div
        className={`group flex items-center gap-1 rounded-md pr-2 text-xs transition ${
          isSelected
            ? "bg-accent-soft text-text-primary"
            : "text-text-secondary hover:bg-surface-raised hover:text-text-primary"
        }`}
        style={{ paddingLeft: `${depth * 12 + 4}px` }}
      >
        {isFolder ? (
          <button
            type="button"
            className="flex size-6 shrink-0 items-center justify-center rounded text-text-muted hover:text-text-primary"
            aria-label={`${isOpen ? "Collapse" : "Expand"} ${node.name}`}
            aria-expanded={isOpen}
            onClick={() => onToggle(node.id)}
          >
            <ChevronRight
              size={12}
              className={`transition-transform ${isOpen ? "rotate-90" : ""}`}
              aria-hidden="true"
            />
          </button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left"
          onClick={() => onSelect(node.id)}
        >
          <span className={`shrink-0 ${nodeAccent(node)}`}>{iconForNode(node, isOpen)}</span>
          <span className="truncate">{node.name}</span>
          {isFolder && childCount > 0 ? (
            <span className="ml-auto shrink-0 text-[10px] tabular-nums text-text-muted">
              {childCount}
            </span>
          ) : null}
          {node.kind === "file" && Number(node.metadata.symbol_count ?? 0) > 0 ? (
            <span className="ml-auto shrink-0 text-[10px] tabular-nums text-text-muted">
              {Number(node.metadata.symbol_count)}
            </span>
          ) : null}
        </button>
      </div>
      {isFolder && isOpen
        ? item.children.map((child) => (
            <TreeRow
              key={child.node.id}
              item={child}
              depth={depth + 1}
              expanded={expanded}
              selectedId={selectedId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))
        : null}
    </div>
  );
}

function LanguageBar({ languages }: { languages: LanguageStat[] }) {
  const maxFiles = Math.max(...languages.map((language) => language.file_count), 1);
  return (
    <div className="space-y-2">
      {languages.slice(0, 6).map((language) => (
        <div key={language.language}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
            <span className="truncate text-text-secondary">{language.language}</span>
            <span className="shrink-0 tabular-nums text-text-muted">{language.file_count}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-surface-inset">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.max(4, (language.file_count / maxFiles) * 100)}%`,
                backgroundColor: LANGUAGE_COLORS[language.language] ?? "var(--accent)",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SourceExplorer({
  graph,
  isLoading,
  isRefreshing,
  error,
  selectedId,
  onSelect,
  onRefresh,
}: SourceExplorerProps) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["project:root"]));
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const tree = useMemo(() => (graph ? buildFileTree(graph.nodes) : null), [graph]);
  const results = useMemo(() => {
    if (!graph || !query.trim()) {
      return [];
    }
    return graph.nodes.filter((node) => nodeMatches(node, query)).slice(0, 80);
  }, [graph, query]);

  const effectiveExpanded = useMemo(() => {
    const next = new Set(expanded);
    if (tree) {
      next.add(tree.node.id);
      for (const child of tree.children) {
        if (child.node.kind === "folder") {
          next.add(child.node.id);
        }
      }
    }
    if (graph && selectedId) {
      const selected = graph.nodes.find((node) => node.id === selectedId);
      if (selected) {
        for (const folderId of ancestorFolderIds(selected)) {
          next.add(folderId);
        }
      }
    }
    for (const folderId of collapsed) {
      next.delete(folderId);
    }
    return next;
  }, [collapsed, expanded, graph, selectedId, tree]);

  function toggleFolder(nodeId: string) {
    if (effectiveExpanded.has(nodeId)) {
      setCollapsed((previous) => new Set(previous).add(nodeId));
      setExpanded((previous) => {
        const next = new Set(previous);
        next.delete(nodeId);
        return next;
      });
    } else {
      setCollapsed((previous) => {
        const next = new Set(previous);
        next.delete(nodeId);
        return next;
      });
      setExpanded((previous) => new Set(previous).add(nodeId));
    }
  }

  return (
    <Panel
      title="Source Explorer"
      icon={FolderOpen}
      className="atlas-explorer"
      actions={
        <>
          <Badge variant="outline">
            {graph ? `${formatCount(graph.project.file_count)} files` : "no scan"}
          </Badge>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Rescan the local Digital Tailor source"
            className="inline-flex size-7 items-center justify-center rounded-md text-text-muted transition hover:bg-surface-raised hover:text-text-primary disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              className={isRefreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
          </button>
        </>
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-border p-2">
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search files, symbols, routes…"
              aria-label="Search the local codebase"
              className="h-8 w-full rounded-md border border-border bg-surface-inset pr-2 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:border-border-strong focus:outline-none"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-1.5 py-2">
          {isLoading ? (
            <EmptyState
              icon={LoaderCircle}
              title="Scanning local source"
              description="Reading the Digital Tailor checkout and parsing its source files."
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
          ) : query.trim() ? (
            results.length > 0 ? (
              <div className="space-y-0.5">
                {results.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onSelect(node.id)}
                    className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition ${
                      selectedId === node.id
                        ? "bg-accent-soft text-text-primary"
                        : "text-text-secondary hover:bg-surface-raised hover:text-text-primary"
                    }`}
                  >
                    <span className={`shrink-0 ${nodeAccent(node)}`}>
                      {iconForNode(node, false)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{node.name}</span>
                      <span className="block truncate text-[10px] text-text-muted">
                        {node.path}
                        {node.start_line ? `:${node.start_line}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[9px] tracking-wide text-text-muted uppercase">
                      {node.kind === "symbol" ? node.symbol_kind : node.kind}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Search}
                title="No matching source"
                description="Try a file name, folder, component, route, or table name."
                compact
              />
            )
          ) : tree ? (
            <TreeRow
              item={tree}
              depth={0}
              expanded={effectiveExpanded}
              selectedId={selectedId}
              onToggle={toggleFolder}
              onSelect={onSelect}
            />
          ) : (
            <EmptyState
              icon={FolderOpen}
              title="No source files found"
              description="The configured local project has no supported source files."
              compact
            />
          )}
        </div>

        <div className="border-t border-border p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-text-muted uppercase">
              <Code2 size={12} aria-hidden="true" />
              Languages
            </span>
            <span className="text-[10px] text-text-muted">
              {graph ? `${graph.languages.length} detected` : "—"}
            </span>
          </div>
          {graph ? (
            <LanguageBar languages={graph.languages} />
          ) : (
            <p className="text-[11px] text-text-muted">Language data appears after the first scan.</p>
          )}
        </div>
      </div>
    </Panel>
  );
}
