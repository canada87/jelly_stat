import type { BulkEditRequest, BulkEditResponse, Collection, FilterNode, ItemKind, Movie } from "../types";

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

function stripIds(node: FilterNode): unknown {
  if (node.kind === "group") {
    const { id: _id, children, ...rest } = node;
    return { ...rest, children: children.map(stripIds) };
  }
  const { id: _id, ...rest } = node;
  return rest;
}

export function filterMovies(filter: FilterNode | null, refresh = false, kind: ItemKind = "all"): Promise<Movie[]> {
  let body: unknown = filter ? stripIds(filter) : null;
  if (kind !== "all") {
    const byType = { kind: "condition", field: "itemType", op: "include", value: kind };
    body = { kind: "group", operator: "AND", children: body ? [body, byType] : [byType] };
  }
  return fetch("/api/movies/filter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filter: body, refresh }),
  }).then((r) => handle<Movie[]>(r));
}

export function movieImageUrl(itemId: string): string {
  return `/api/movies/${itemId}/image`;
}

export function getCollections(): Promise<Collection[]> {
  return fetch("/api/collections").then((r) => handle<Collection[]>(r));
}

export function bulkEdit(request: BulkEditRequest): Promise<BulkEditResponse> {
  return fetch("/api/movies/bulk-edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  }).then((r) => handle<BulkEditResponse>(r));
}
