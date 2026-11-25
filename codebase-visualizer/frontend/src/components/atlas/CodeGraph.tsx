import { useCallback, useEffect, useRef } from "react";
import ForceGraph3D, { type ForceGraph3DInstance } from "3d-force-graph";
import * as THREE from "three";

import {
  endpointId,
  isInfrastructureSymbol,
  nodeColor,
  nodeKindLabel,
  nodeSize,
} from "../../features/codebase/graph";
import type { GraphEdge, GraphNode } from "../../features/codebase/types";

type AtlasNode = GraphNode & {
  x?: number;
  y?: number;
  z?: number;
};

type AtlasLink = Omit<GraphEdge, "source" | "target"> & {
  source: string | AtlasNode;
  target: string | AtlasNode;
};

type CodeGraphProps = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedId: string | null;
  showSymbols: boolean;
  showInfrastructure: boolean;
  showLabels: boolean;
  fitSignal: number;
  onSelect: (nodeId: string | null) => void;
};

function supportsWebGL(): boolean {
  return typeof window !== "undefined" && typeof WebGLRenderingContext !== "undefined";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function makeLabelSprite(text: string, color: string, radius: number): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = "600 40px ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "rgba(6, 3, 12, 0.82)";
    const textWidth = Math.min(600, context.measureText(text).width + 38);
    context.beginPath();
    context.roundRect((canvas.width - textWidth) / 2, 18, textWidth, 76, 18);
    context.fill();
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = color;
    context.fillText(text, canvas.width / 2, canvas.height / 2 + 2, 570);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(34, 5.95, 1);
  sprite.position.set(0, radius + 7, 0);
  sprite.renderOrder = 20;
  return sprite;
}

export function CodeGraph({
  nodes,
  edges,
  selectedId,
  showSymbols,
  showInfrastructure,
  showLabels,
  fitSignal,
  onSelect,
}: CodeGraphProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<ForceGraph3DInstance<AtlasNode, AtlasLink> | null>(null);
  const labelsRef = useRef(new Map<string, THREE.Sprite>());
  const onSelectRef = useRef(onSelect);
  const webGlAvailable = supportsWebGL();

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const isNodeVisible = useCallback(
    (node: GraphNode): boolean => {
      if (node.id === selectedId) {
        return true;
      }
      if (node.kind !== "symbol") {
        return true;
      }
      if (isInfrastructureSymbol(node)) {
        return showInfrastructure;
      }
      return showSymbols;
    },
    [selectedId, showInfrastructure, showSymbols],
  );

  useEffect(() => {
    if (!webGlAvailable) {
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const labels = labelsRef.current;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 420);
    const graph = new ForceGraph3D(container, {
      controlType: "orbit",
    }) as unknown as ForceGraph3DInstance<AtlasNode, AtlasLink>;

    graph
      .backgroundColor("#080510")
      .showNavInfo(false)
      .width(width)
      .height(height)
      .nodeRelSize(4)
      .nodeResolution(14)
      .linkResolution(6)
      .nodeOpacity(0.92)
      .linkOpacity(0.32)
      .linkWidth((link) => (link.kind === "imports" ? 0.9 : 0.22))
      .linkColor((link) => {
        if (link.kind === "imports") {
          return "#e879c7";
        }
        if (link.kind === "defines") {
          return "#7c5cff";
        }
        return "#31405d";
      })
      .linkDirectionalParticles((link) => (link.kind === "imports" ? 1 : 0))
      .linkDirectionalParticleWidth(0.75)
      .linkDirectionalParticleSpeed(0.004)
      .linkDirectionalParticleColor(() => "#ffd1ec")
      .nodeLabel((node) => {
        const signature = node.signature ? `<div class="mt-1 text-text-muted">${escapeHtml(node.signature)}</div>` : "";
        return `<div style="max-width:320px;padding:8px 10px;border:1px solid #33224a;border-radius:8px;background:#120a1f;color:#f5eaff;font:11px ui-sans-serif,system-ui"><div style="font-weight:600">${escapeHtml(node.name)}</div><div style="margin-top:2px;color:#b9a6d4">${escapeHtml(nodeKindLabel(node))} · ${escapeHtml(node.path)}</div>${signature}</div>`;
      })
      .linkLabel((link) => {
        const specifier = String(link.metadata.specifier ?? "");
        return specifier ? `<span style="color:#f3c9e8">${escapeHtml(specifier)}</span>` : "";
      })
      .nodeThreeObjectExtend(true)
      .onNodeClick((node) => {
        if (node.id != null) {
          onSelectRef.current(String(node.id));
        }
      })
      .onBackgroundClick(() => {
        onSelectRef.current(null);
      })
      .onEngineStop(() => {
        graph.zoomToFit(650, 90);
      });

    graph.lights([
      new THREE.AmbientLight(0xf4e8ff, 1.65),
      new THREE.PointLight(0xff70bf, 2.8, 2200),
      new THREE.PointLight(0x7c5cff, 2.2, 2200),
    ]);
    graph.scene().fog = new THREE.FogExp2(0x080510, 0.0011);

    const starGeometry = new THREE.BufferGeometry();
    const starPositions = new Float32Array(1_200 * 3);
    for (let index = 0; index < starPositions.length; index += 3) {
      starPositions[index] = (Math.random() - 0.5) * 2_600;
      starPositions[index + 1] = (Math.random() - 0.5) * 2_600;
      starPositions[index + 2] = (Math.random() - 0.5) * 2_600;
    }
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMaterial = new THREE.PointsMaterial({
      color: 0xd8b4ff,
      size: 1.25,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeometry, starMaterial);
    graph.scene().add(stars);

    const resizeObserver = new ResizeObserver(() => {
      if (!containerRef.current) {
        return;
      }
      graph.width(Math.max(containerRef.current.clientWidth, 320));
      graph.height(Math.max(containerRef.current.clientHeight, 420));
    });
    resizeObserver.observe(container);

    graphRef.current = graph;

    return () => {
      resizeObserver.disconnect();
      graph.scene().remove(stars);
      starGeometry.dispose();
      starMaterial.dispose();
      for (const label of labels.values()) {
        const material = label.material as THREE.SpriteMaterial;
        material.map?.dispose();
        material.dispose();
      }
      labels.clear();
      graph._destructor();
      graphRef.current = null;
      container.innerHTML = "";
    };
  }, [webGlAvailable]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    graph.graphData({
      nodes: nodes.map((node) => ({ ...node })),
      links: edges.map((edge) => ({ ...edge })),
    });
    const timer = window.setTimeout(() => graph.zoomToFit(900, 100), 1_050);
    return () => window.clearTimeout(timer);
  }, [edges, nodes]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    graph.nodeColor((node) => nodeColor(node, node.id === selectedId));
    graph.nodeVal((node) => nodeSize(node) * (node.id === selectedId ? 1.35 : 1));
    graph.refresh();
  }, [selectedId]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    graph.nodeVisibility(isNodeVisible);
    const visibleIds = new Set(nodes.filter(isNodeVisible).map((node) => node.id));
    graph.linkVisibility((link) => {
      const source = endpointId(link.source);
      const target = endpointId(link.target);
      return visibleIds.has(source) && visibleIds.has(target);
    });
    graph.refresh();
  }, [isNodeVisible, nodes]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) {
      return;
    }
    graph.nodeThreeObject((node) => {
      if (
        !showLabels ||
        (node.kind !== "project" && node.kind !== "folder")
      ) {
        return new THREE.Group();
      }
      let label = labelsRef.current.get(node.id);
      if (!label) {
        label = makeLabelSprite(
          node.name,
          nodeColor(node, false),
          Math.cbrt(nodeSize(node)) * 4,
        );
        labelsRef.current.set(node.id, label);
      }
      return label;
    });
    graph.refresh();
  }, [showLabels]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || !selectedId) {
      return;
    }
    const liveNode = graph.graphData().nodes.find((node) => node.id === selectedId);
    if (
      !liveNode ||
      liveNode.x === undefined ||
      liveNode.y === undefined ||
      liveNode.z === undefined
    ) {
      return;
    }
    const { x, y, z } = liveNode;
    const scale = 1.7;
    graph.cameraPosition(
      { x: x * scale, y: y * scale, z: z * scale + 90 },
      { x, y, z },
      900,
    );
  }, [selectedId]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || fitSignal === 0) {
      return;
    }
    graph.zoomToFit(850, 100);
  }, [fitSignal]);

  if (!webGlAvailable) {
    return (
      <div
        className="flex h-full min-h-[420px] flex-col items-center justify-center gap-3 px-8 text-center"
        data-testid="graph-fallback"
      >
        <div className="rounded-full border border-border-strong bg-accent-soft px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-accent-strong uppercase">
          WebGL preview
        </div>
        <p className="max-w-md text-sm text-text-secondary">
          The 3D scene requires WebGL. The parsed graph is loaded with{" "}
          <strong className="text-text-primary">{nodes.length}</strong> nodes and{" "}
          <strong className="text-text-primary">{edges.length}</strong> confirmed relationships.
        </p>
        <p className="text-[11px] text-text-muted">
          Open this page in a WebGL-capable browser to explore the Digital Tailor source atlas.
        </p>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full min-h-[420px] w-full" />;
}
