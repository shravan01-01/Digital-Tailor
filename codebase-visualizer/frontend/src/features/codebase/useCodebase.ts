import { useQuery } from "@tanstack/react-query";

import { fetchLocalGraph, fetchSourceFile } from "./api";

export function useLocalGraph() {
  return useQuery({
    queryKey: ["local-codebase", "graph"],
    queryFn: ({ signal }) => fetchLocalGraph(signal),
    staleTime: 15_000,
    retry: 1,
  });
}

export function useSourceFile(path: string | null) {
  return useQuery({
    queryKey: ["local-codebase", "source", path],
    queryFn: ({ signal }) => fetchSourceFile(path as string, signal),
    enabled: Boolean(path),
    staleTime: 30_000,
    retry: 1,
  });
}
