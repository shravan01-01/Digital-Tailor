import type { GraphNode, NodeKind, SymbolKind } from "./types";

export const NODE_COLORS: Record<NodeKind, string> = {
  project: "#ff70bf",
  folder: "#a78bfa",
  file: "#5eead4",
  symbol: "#c084fc",
};

export const SYMBOL_COLORS: Record<SymbolKind, string> = {
  component: "#f472b6",
  function: "#a78bfa",
  class: "#fbbf24",
  type: "#94a3b8",
  route: "#34d399",
  table: "#fb923c",
};

export function nodeColor(node: GraphNode, selected: boolean): string {
  if (selected) {
    return "#ffffff";
  }
  if (node.kind === "symbol" && node.symbol_kind) {
    return SYMBOL_COLORS[node.symbol_kind];
  }
  return NODE_COLORS[node.kind];
}

export function nodeSize(node: GraphNode): number {
  if (node.kind === "project") {
    return 34;
  }
  if (node.kind === "folder") {
    const childCount = Number(node.metadata.child_count ?? 0);
    return Math.min(18, 8 + Math.sqrt(childCount) * 1.8);
  }
  if (node.kind === "file") {
    return 4.5;
  }
  if (node.symbol_kind === "route" || node.symbol_kind === "table") {
    return 2.4;
  }
  if (node.symbol_kind === "class" || node.symbol_kind === "type") {
    return 2.2;
  }
  return 1.6;
}

export function nodeKindLabel(node: GraphNode): string {
  if (node.kind === "symbol") {
    return node.symbol_kind ?? "symbol";
  }
  return node.kind;
}

export function isInfrastructureSymbol(node: GraphNode): boolean {
  return node.symbol_kind === "route" || node.symbol_kind === "table";
}

export function endpointId(endpoint: unknown): string {
  if (typeof endpoint === "string" || typeof endpoint === "number") {
    return String(endpoint);
  }
  if (endpoint && typeof endpoint === "object" && "id" in endpoint) {
    return String((endpoint as { id?: unknown }).id ?? "");
  }
  return "";
}

export function nodeMatches(node: GraphNode, query: string): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return true;
  }
  return (
    node.name.toLowerCase().includes(normalized) ||
    node.path.toLowerCase().includes(normalized) ||
    nodeKindLabel(node).toLowerCase().includes(normalized)
  );
}
