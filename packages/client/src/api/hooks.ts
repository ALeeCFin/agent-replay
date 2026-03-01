import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import type {
  ProjectListResponse,
  SessionListResponse,
  SessionDetailResponse,
  MessageListResponse,
  TimelineResponse,
  SearchResponse,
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
