import express, { type Express } from "express";
import cors from "cors";
import { getDb } from "./db/connection.js";

const PORT = process.env["PORT"] !== undefined ? Number(process.env["PORT"]) : 3001;

const app: Express = express();

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(cors());
app.use(express.json());

// ─── Health check ─────────────────────────────────────────────────────────────

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── Initialize DB on startup ─────────────────────────────────────────────────

try {
  // Calling getDb() triggers the singleton initialization:
  // opens the connection, sets WAL mode, runs schema.sql
  getDb();
  console.log("Database initialized successfully");
} catch (err) {
  console.error("Failed to initialize database:", err);
  process.exit(1);
}

// ─── Start server ─────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Claude Replay server running on http://localhost:${PORT}`);
});

export { app };
