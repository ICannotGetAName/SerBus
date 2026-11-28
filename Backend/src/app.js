import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import config from "./config.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import friendRoutes from "./routes/friendRoutes.js";
import locationRoutes from "./routes/locationRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// API route modules.
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/messages", messageRoutes);
app.get("/api/meta", (req, res) => {
  res.json({
    demoSeconds: config.DEMO_SECONDS,
    demoDelayMinutes: config.DEMO_DELAY_MINUTES,
    offline: config.OFFLINE,
  });
});
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));

// When the frontend has been built, serve it from here too, so the whole app
// is reachable at one address (for phones on the same network or a deployment).
if (fs.existsSync(path.join(config.FRONTEND_DIST, "index.html"))) {
  app.use(express.static(config.FRONTEND_DIST));
  app.get("*", (req, res) => res.sendFile(path.join(config.FRONTEND_DIST, "index.html")));
}

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Request body is not valid JSON" });
  }
  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server" });
});

export default app;
