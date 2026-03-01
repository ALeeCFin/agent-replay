import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ProjectListResponse,
  SessionListResponse,
  SessionDetailResponse,
  MessageListResponse,
  TimelineResponse,
  SearchResponse,
  BookmarkListResponse,
  BookmarkRecord,
  BookmarkCreateRequest,
  BookmarkUpdateRequest,
} from "@claude-replay/shared";

const BASE = "/api";

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export function useProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: () => fetchJson<ProjectListResponse>(`${BASE}/projects`),
  });
}

export function useProjectSessions(projectId: number | null) {
  return useQuery({
    queryKey: ["sessions", projectId],
    queryFn: () =>
      fetchJson<SessionListResponse>(
        `${BASE}/projects/${projectId}/sessions?limit=100&offset=0`
      ),
    enabled: projectId !== null,
  });
}

export function useSession(sessionId: number | null) {
  return useQuery({
    queryKey: ["session", sessionId],
    queryFn: () =>
      fetchJson<SessionDetailResponse>(`${BASE}/sessions/${sessionId}`),
    enabled: sessionId !== null,
  });
}

const PAGE_SIZE = 50;

export function useSessionMessages(sessionId: number | null) {
  return useInfiniteQuery({
    queryKey: ["messages", sessionId],
    queryFn: ({ pageParam = 0 }) =>
      fetchJson<MessageListResponse>(
        `${BASE}/sessions/${sessionId}/messages?limit=${PAGE_SIZE}&offset=${pageParam}`
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      const fetched = lastPage.offset + lastPage.items.length;
      return fetched < lastPage.total ? fetched : undefined;
    },
    enabled: sessionId !== null,
  });
}

export function useTimeline(sessionId: number | null) {
  return useQuery({
    queryKey: ["timeline", sessionId],
    queryFn: () =>
      fetchJson<TimelineResponse>(`${BASE}/sessions/${sessionId}/timeline`),
    enabled: sessionId !== null,
  });
}

export function useSearch(query: string) {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () =>
      fetchJson<SearchResponse>(
        `${BASE}/search?q=${encodeURIComponent(query)}`
      ),
    enabled: query.length > 1,
  });
}

export function useBookmarks(sessionId: number | null) {
  return useQuery({
    queryKey: ["bookmarks", sessionId],
    queryFn: () =>
      fetchJson<BookmarkListResponse>(`${BASE}/sessions/${sessionId}/bookmarks`),
    enabled: sessionId !== null,
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function patchJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

async function deleteReq(url: string): Promise<void> {
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
}

export function useCreateBookmark(sessionId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BookmarkCreateRequest) =>
      postJson<BookmarkRecord>(`${BASE}/bookmarks`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookmarks", sessionId] }),
  });
}

export function useUpdateBookmark(sessionId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: BookmarkUpdateRequest & { id: number }) =>
      patchJson<BookmarkRecord>(`${BASE}/bookmarks/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookmarks", sessionId] }),
  });
}

export function useDeleteBookmark(sessionId: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deleteReq(`${BASE}/bookmarks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookmarks", sessionId] }),
  });
}

// ─── Stats & Cost ─────────────────────────────────────────────────────────────

import type {
  SessionStatsResponse,
  PerMessageCostResponse,
  ErrorListResponse,
  FileActivityResponse,
} from "@claude-replay/shared";

export function useSessionStats(sessionId: number | null) {
  return useQuery({
    queryKey: ["stats", sessionId],
    queryFn: () =>
      fetchJson<SessionStatsResponse>(`${BASE}/sessions/${sessionId}/stats`),
    enabled: sessionId !== null,
  });
}

export function usePerMessageCost(sessionId: number | null) {
  return useQuery({
    queryKey: ["stats-per-message", sessionId],
    queryFn: () =>
      fetchJson<PerMessageCostResponse>(
        `${BASE}/sessions/${sessionId}/stats/per-message`
      ),
    enabled: sessionId !== null,
  });
}

// ─── Error Detection ──────────────────────────────────────────────────────────

export function useSessionErrors(sessionId: number | null) {
  return useQuery({
    queryKey: ["errors", sessionId],
    queryFn: () =>
      fetchJson<ErrorListResponse>(`${BASE}/sessions/${sessionId}/errors`),
    enabled: sessionId !== null,
  });
}

// ─── File Activity ────────────────────────────────────────────────────────────

export function useFileActivity(sessionId: number | null) {
  return useQuery({
    queryKey: ["files", sessionId],
    queryFn: () =>
      fetchJson<FileActivityResponse>(`${BASE}/sessions/${sessionId}/files`),
    enabled: sessionId !== null,
  });
}

// ─── Compare ─────────────────────────────────────────────────────────────────

import type { CompareResponse } from "@claude-replay/shared";

export function useCompare(sessionAId: number | null, sessionBId: number | null) {
  return useQuery({
    queryKey: ["compare", sessionAId, sessionBId],
    queryFn: () =>
      fetchJson<CompareResponse>(
        `${BASE}/compare?sessionA=${sessionAId}&sessionB=${sessionBId}`
      ),
    enabled: sessionAId !== null && sessionBId !== null,
  });
}

// ─── On-demand import ─────────────────────────────────────────────────────────

export function useOnDemandImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionUuid: string) => {
      const res = await fetch(`${BASE}/import/session/${sessionUuid}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<{ success: boolean; sessionId: number }>;
    },
    onSuccess: (_data, _vars, _ctx) => {
      void qc.invalidateQueries({ queryKey: ["sessions"] });
      void qc.invalidateQueries({ queryKey: ["messages"] });
    },
  });
}
