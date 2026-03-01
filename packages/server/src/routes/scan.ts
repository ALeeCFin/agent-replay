/**
 * Scan & Import routes:
 *   POST /api/scan                  — scan ~/.claude/projects/ and discover sessions
 *   POST /api/import                — queue import of sessions ({ sessionIds[] | all: true })
 *   POST /api/import/session/:uuid  — on-demand import of a single session
 *   GET  /api/import/progress       — SSE stream of import progress events
 */
import { Router, type IRouter } from "express";
import type { Request, Response } from "express";
import { scanProjects } from "../scanner/project-scanner.js";
import { discoverSessions } from "../scanner/session-discovery.js";
import { importSession, addProgressListener, queueImports } from "../importer/session-importer.js";
import {
  listAllProjects,
  getPendingOrErroredSessionIds,
  getSessionByUuid,
  getSessionAfterImport,
} from "../services/scan-queries.js";
import type {
  ScanResponse,
  ImportRequest,
  ImportResponse,
  ImportProgressEvent,
} from "@claude-replay/shared";

export const scanRouter: IRouter = Router();

// ─── POST /api/scan ───────────────────────────────────────────────────────────

scanRouter.post("/scan", (_req: Request, res: Response): void => {
  try {
    const projects = scanProjects();
    let totalSessions = 0;

    for (const project of projects) {
      const sessions = discoverSessions(project.id, project.encoded_path);
      totalSessions += sessions.length;
    }

    const refreshedProjects = listAllProjects();

    const response: ScanResponse = {
      projects_found: projects.length,
      sessions_found: totalSessions,
      projects: refreshedProjects,
    };

    res.json(response);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: "Internal Server Error", message: msg, statusCode: 500 });
  }
});

// ─── POST /api/import ─────────────────────────────────────────────────────────

scanRouter.post("/import", (req: Request, res: Response): void => {
  const body = req.body as ImportRequest;

  let sessionIds: number[];

  if (body.all === true) {
    sessionIds = getPendingOrErroredSessionIds();
  } else if (Array.isArray(body.sessionIds)) {
    sessionIds = body.sessionIds.map(Number).filter((id) => !isNaN(id));
  } else {
    res.status(400).json({
      error: "Bad Request",
      message: "Provide sessionIds array or all: true",
      statusCode: 400,
    });
    return;
  }

  if (sessionIds.length === 0) {
    const response: ImportResponse = { queued: 0, sessionIds: [] };
    res.json(response);
    return;
  }

  queueImports(sessionIds);

  const response: ImportResponse = { queued: sessionIds.length, sessionIds };
  res.json(response);
});

// ─── POST /api/import/session/:uuid ──────────────────────────────────────────

scanRouter.post("/import/session/:uuid", async (req: Request, res: Response): Promise<void> => {
  const uuid = req.params["uuid"];

  if (uuid === undefined || uuid.length === 0) {
    res.status(400).json({ error: "Bad Request", message: "Missing session UUID", statusCode: 400 });
    return;
  }

  const sessionRow = getSessionByUuid(uuid);

  if (sessionRow === undefined) {
    res.status(404).json({ error: "Not Found", message: "Session not found", statusCode: 404 });
    return;
  }

  try {
    await importSession(sessionRow.id);
    const updated = getSessionAfterImport(sessionRow.id);
    res.json({ success: true, sessionId: sessionRow.id, ...updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: "Import Failed", message: msg, statusCode: 500 });
  }
});

// ─── GET /api/import/progress (SSE) ──────────────────────────────────────────

scanRouter.get("/import/progress", (req: Request, res: Response): void => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  res.write("data: {\"type\":\"connected\"}\n\n");

  const removeListener = addProgressListener((event: ImportProgressEvent) => {
    const data = JSON.stringify(event);
    res.write(`data: ${data}\n\n`);
  });

  const keepalive = setInterval(() => {
    res.write(": keepalive\n\n");
  }, 15000);

  req.on("close", () => {
    clearInterval(keepalive);
    removeListener();
  });
});
