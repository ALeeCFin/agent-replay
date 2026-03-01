import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { createServer } from "node:http";
import cors from "cors";
import { getDb } from "./db/connection.js";
import { projectsRouter } from "./routes/projects.js";
import { sessionsRouter } from "./routes/sessions.js";
import { messagesRouter } from "./routes/messages.js";
import { timelineRouter } from "./routes/timeline.js";
import { scanRouter } from "./routes/scan.js";
import { searchRouter } from "./routes/search.js";
import { bookmarksRouter } from "./routes/bookmarks.js";
import { statsRouter } from "./routes/stats.js";
import { filesRouter } from "./routes/files.js";
import { errorsRouter } from "./routes/errors.js";
import { exportRouter } from "./routes/export.js";
import { compareRouter } from "./routes/compare.js";
import { attachTerminalWebSocket } from "./websocket/terminal-ws.js";
import type { ApiError } from "@claude-replay/shared";

const PORT = process.env["PORT"] !== undefined ? Number(process.env["PORT"]) : 3001;

const app: Express = express();

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(cors());
app.use(express.json());

// ─── Health check ─────────────────────────────────────────────────────────────

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── API Routes ───────────────────────────────────────────────────────────────

app.use("/api", projectsRouter);
app.use("/api", sessionsRouter);
app.use("/api", messagesRouter);
app.use("/api", timelineRouter);
app.use("/api", scanRouter);
app.use("/api", searchRouter);
app.use("/api", bookmarksRouter);
app.use("/api", statsRouter);
app.use("/api", filesRouter);
app.use("/api", errorsRouter);
app.use("/api", exportRouter);
app.use("/api", compareRouter);

// ─── Error middleware ─────────────────────────────────────────────────────────

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode = (typeof err === "object" && err !== null && "statusCode" in err)
    ? (err as { statusCode: number }).statusCode
    : 500;
  const message = err instanceof Error ? err.message : String(err);
  const response: ApiError = {
    error: "Internal Server Error",
    message,
    statusCode,
  };
  res.status(statusCode).json(response);
});

// ─── Initialize DB on startup ─────────────────────────────────────────────────

try {
  getDb();
  console.log("Database initialized successfully");
} catch (err) {
  console.error("Failed to initialize database:", err);
  process.exit(1);
}

// ─── Start server with WebSocket support ──────────────────────────────────────

const httpServer = createServer(app);
attachTerminalWebSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`Claude Replay server running on http://localhost:${PORT}`);
  console.log(`WebSocket terminal available on ws://localhost:${PORT}/ws`);
});

export { app };
