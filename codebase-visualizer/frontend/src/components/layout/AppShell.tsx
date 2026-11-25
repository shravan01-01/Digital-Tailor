import { useEffect, useState } from "react";

import { useLocalGraph } from "../../features/codebase/useCodebase";
import type { GraphNode } from "../../features/codebase/types";
import { AtlasHeader } from "../atlas/AtlasHeader";
import { GraphPanel } from "../atlas/GraphPanel";
import { NodeInspector } from "../atlas/NodeInspector";
import { SourceExplorer } from "../atlas/SourceExplorer";
import { StatusBar } from "./StatusBar";
import { TopBar } from "./TopBar";

function readInitialNodeId(): string | null {
  return new URLSearchParams(window.location.search).get("node");
}

export function AppShell() {
  const graphQuery = useLocalGraph();
  const graph = graphQuery.data ?? null;
  const [selectedId, setSelectedId] = useState<string | null>(readInitialNodeId);
  const [selectionTouched, setSelectionTouched] = useState(false);
  const [showSymbols, setShowSymbols] = useState(true);
  const [showInfrastructure, setShowInfrastructure] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);

  const requestedNode = graph?.nodes.find((node) => node.id === selectedId) ?? null;
  const fallbackProject = graph?.nodes.find((node) => node.kind === "project") ?? null;
  const selectedNode: GraphNode | null =
    requestedNode ?? (!selectionTouched ? fallbackProject : null);
  const activeSelectedId = selectedNode?.id ?? null;

  useEffect(() => {
    const url = new URL(window.location.href);
    if (activeSelectedId) {
      url.searchParams.set("node", activeSelectedId);
    } else {
      url.searchParams.delete("node");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [activeSelectedId]);

  const error =
    graphQuery.error instanceof Error
      ? graphQuery.error.message
      : graphQuery.isError
        ? "The local source scan could not be loaded."
        : null;

  function handleSelect(nodeId: string | null) {
    setSelectionTouched(true);
    setSelectedId(nodeId);
  }

  function handleRefresh() {
    void graphQuery.refetch();
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text-primary lg:h-screen lg:overflow-hidden">
      <TopBar />
      <main className="mx-auto flex w-full max-w-[1900px] flex-1 flex-col gap-3 p-3 lg:min-h-0">
        <AtlasHeader graph={graph} isRefreshing={graphQuery.isFetching && !graphQuery.isPending} />
        <div className="atlas-grid min-h-0 flex-1">
          <SourceExplorer
            graph={graph}
            isLoading={graphQuery.isPending}
            isRefreshing={graphQuery.isFetching}
            error={error}
            selectedId={activeSelectedId}
            onSelect={handleSelect}
            onRefresh={handleRefresh}
          />
          <GraphPanel
            graph={graph}
            selectedId={activeSelectedId}
            isLoading={graphQuery.isPending}
            error={error}
            showSymbols={showSymbols}
            showInfrastructure={showInfrastructure}
            showLabels={showLabels}
            fitSignal={fitSignal}
            onToggleSymbols={() => setShowSymbols((value) => !value)}
            onToggleInfrastructure={() => setShowInfrastructure((value) => !value)}
            onToggleLabels={() => setShowLabels((value) => !value)}
            onFit={() => setFitSignal((value) => value + 1)}
            onSelect={handleSelect}
          />
          <NodeInspector
            key={selectedNode?.id ?? "empty"}
            graph={graph}
            selectedNode={selectedNode}
            isLoading={graphQuery.isPending}
            error={error}
            onSelect={handleSelect}
          />
        </div>
      </main>
      <StatusBar graph={graph} />
    </div>
  );
}
