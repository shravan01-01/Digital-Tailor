import type { GraphNode } from "./types";

export type NodeTree = {
  node: GraphNode;
  children: NodeTree[];
};

const TREE_KINDS = new Set(["project", "folder", "file"]);

export function buildFileTree(nodes: GraphNode[]): NodeTree | null {
  const treeNodes = nodes.filter((node) => TREE_KINDS.has(node.kind));
  const byParent = new Map<string, GraphNode[]>();
  for (const node of treeNodes) {
    if (!node.parent_id) {
      continue;
    }
    const siblings = byParent.get(node.parent_id) ?? [];
    siblings.push(node);
    byParent.set(node.parent_id, siblings);
  }

  const sortNodes = (items: GraphNode[]) =>
    [...items].sort((left, right) => {
      const leftRank = left.kind === "folder" ? 0 : 1;
      const rightRank = right.kind === "folder" ? 0 : 1;
      if (leftRank !== rightRank) {
        return leftRank - rightRank;
      }
      return left.name.localeCompare(right.name);
    });

  const root = treeNodes.find((node) => node.kind === "project");
  if (!root) {
    return null;
  }

  function walk(node: GraphNode): NodeTree {
    return {
      node,
      children: sortNodes(byParent.get(node.id) ?? []).map(walk),
    };
  }

  return walk(root);
}

export function ancestorFolderIds(node: GraphNode): string[] {
  const ids: string[] = [];
  const parts = node.path.split("/").filter(Boolean);
  if (node.kind === "file" || node.kind === "symbol") {
    parts.pop();
  }
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    ids.push(`folder:${current}`);
  }
  return ids;
}
