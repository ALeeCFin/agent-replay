/**
 * GET /api/sessions/:id/export — export session as markdown, HTML, or PDF.
 */
import { Router, type IRouter } from "express";
import { getExportData } from "../services/export-queries.js";
import { generateMarkdown, generateHtml } from "../services/export-generator.js";

export const exportRouter: IRouter = Router();

exportRouter.get("/sessions/:id/export", (req, res) => {
  const sessionId = Number(req.params["id"]);

  if (isNaN(sessionId)) {
    res.status(400).json({ error: "Bad Request", message: "Invalid session id", statusCode: 400 });
    return;
  }

  const format = (req.query["format"] as string | undefined) ?? "md";
  if (!["md", "html", "pdf"].includes(format)) {
    res.status(400).json({ error: "Bad Request", message: "format must be md, html, or pdf", statusCode: 400 });
    return;
  }

  const filtersParam = (req.query["filters"] as string | undefined) ?? "";
  const excludeSet = new Set(filtersParam.split(",").map((s) => s.trim()).filter(Boolean));
  const includeMetadata = req.query["includeMetadata"] === "true";

  const data = getExportData(sessionId);

  if (data === undefined) {
    res.status(404).json({ error: "Not Found", message: "Session not found", statusCode: 404 });
    return;
  }

  const { title, messages, blocksByMessage } = data;
  const safeName = title.replace(/[^a-z0-9]/gi, "-").toLowerCase().slice(0, 50);

  if (format === "md") {
    const md = generateMarkdown(messages, blocksByMessage, excludeSet, includeMetadata, title);
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}.md"`);
    res.send(md);
  } else if (format === "html") {
    const html = generateHtml(messages, blocksByMessage, excludeSet, includeMetadata, title);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}.html"`);
    res.send(html);
  } else {
    res.status(501).json({
      error: "Not Implemented",
      message: "PDF export requires puppeteer — use format=html instead",
      statusCode: 501,
    });
  }
});
