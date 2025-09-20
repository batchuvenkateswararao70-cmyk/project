import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleDemo } from "./routes/demo";
import { login, me, register, requireAdmin, requireAuth, updateProfile } from "./routes/auth";
import { confirmStripe, history, initiateDonation, listCauses, createCause, updateCause, stats, receipt } from "./routes/donations";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Health
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  // Demo
  app.get("/api/demo", handleDemo);

  // Auth
  app.post("/api/auth/register", register);
  app.post("/api/auth/login", login);
  app.get("/api/auth/me", requireAuth, me);

  // Profile
  app.post("/api/profile/update", requireAuth, updateProfile);

  // Causes
  app.get("/api/causes", listCauses);
  app.post("/api/causes", requireAuth, requireAdmin, createCause);
  app.put("/api/causes/:id", requireAuth, requireAdmin, updateCause);

  // Donations
  app.post("/api/donations/initiate", initiateDonation);
  app.post("/api/donations/confirm", confirmStripe);
  app.get("/api/donations/history", requireAuth, history);
  app.get("/api/donations/receipt/:id", receipt);
  app.get("/api/stats", stats);

  return app;
}
