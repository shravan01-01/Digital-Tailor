export type NodeKind = "project" | "folder" | "file" | "symbol";
export type SymbolKind = "component" | "function" | "class" | "type" | "route" | "table";
export type EdgeKind = "contains" | "defines" | "imports";

export type GraphNode = {
  id: string;
  kind: NodeKind;
  name: string;
  path: string;
  parent_id: string | null;
  language: string | null;
  symbol_kind: SymbolKind | null;
  size_bytes: number | null;
  line_count: number | null;
  start_line: number | null;
  start_column: number | null;
  end_line: number | null;
  end_column: number | null;
  signature: string | null;
  metadata: Record<string, unknown>;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  confidence: "confirmed" | "inferred";
  metadata: Record<string, unknown>;
};

export type UnresolvedImport = {
  source_path: string;
  specifier: string;
  line: number;
  reason: string;
};

export type ExternalImport = {
  package: string;
  count: number;
};

export type LanguageStat = {
  language: string;
  file_count: number;
  line_count: number;
  byte_count: number;
};

export type ProjectSummary = {
  name: string;
  root_path: string;
  scanned_at: string;
  duration_ms: number;
  file_count: number;
  folder_count: number;
  symbol_count: number;
  node_count: number;
  edge_count: number;
  total_bytes: number;
  total_lines: number;
  truncated: boolean;
  warnings: string[];
};

export type LocalGraphResponse = {
  project: ProjectSummary;
  nodes: GraphNode[];
  edges: GraphEdge[];
  languages: LanguageStat[];
  unresolved_imports: UnresolvedImport[];
  external_imports: ExternalImport[];
};

export type SourceFileResponse = {
  path: string;
  language: string;
  size_bytes: number;
  line_count: number;
  content: string;
  truncated: boolean;
};
