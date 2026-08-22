import cors from "cors";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import queryRouter from "./server/routes/query.js";
import { loadChunks } from "./server/lib/retrieve.js";

async function startServer() {
  const app = express();
  const PORT = 3000;
const app = express();

app.use(cors({
  origin: "https://hh2-henna-xi.vercel.app",
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Language"],
}));

// your routes below
  app.use(express.json());
  app.use(
    express.raw({
      type: ["audio/*", "application/octet-stream", "video/webm"],
      limit: "25mb",
    })
  );

  // Pre-load knowledge chunks into in-memory store
  loadChunks();

  // API Routes FIRST
  app.get(["/api/health", "/health"], (req, res) => {
    res.json({ status: "ok", app: "VAANI Voice RAG", port: PORT });
  });

  app.use("/api", queryRouter);
  app.use(queryRouter);

  // Vite middleware in dev or static files in prod
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VAANI Voice RAG Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
