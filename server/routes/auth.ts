import { RequestHandler } from "express";
import crypto from "crypto";

export interface User { id: string; name: string; email: string; passwordHash: string; isAdmin?: boolean }

const users = new Map<string, User>();

const SECRET = process.env.AUTH_HMAC_SECRET || "dev-secret";

function id(): string { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`; }
function hash(pw: string) { return crypto.createHash("sha256").update(pw).digest("hex"); }
function sign(payload: object) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}
export function verify(token: string): any | null {
  try {
    const [body, sig] = token.split(".");
    const expected = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
    if (expected !== sig) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload;
  } catch { return null; }
}

export const requireAuth: RequestHandler = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const payload = token ? verify(token) : null;
  if (!payload) return res.status(401).json({ error: "Unauthorized" });
  // @ts-ignore
  req.userId = payload.sub;
  next();
};

export const register: RequestHandler = (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: "Missing fields" });
  const exists = Array.from(users.values()).find(u=>u.email.toLowerCase()===String(email).toLowerCase());
  if (exists) return res.status(409).json({ error: "Email already registered" });
  const admins = (process.env.ADMIN_EMAILS || "").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean);
  const isAdmin = admins.includes(String(email).toLowerCase());
  const user: User = { id: id(), name, email, passwordHash: hash(password), isAdmin };
  users.set(user.id, user);
  const token = sign({ sub: user.id, email: user.email, admin: isAdmin });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, isAdmin } });
};

export const login: RequestHandler = (req, res) => {
  const { email, password } = req.body || {};
  const user = Array.from(users.values()).find(u=>u.email.toLowerCase()===String(email).toLowerCase());
  if (!user || user.passwordHash !== hash(password||"")) return res.status(401).json({ error: "Invalid credentials" });
  const token = sign({ sub: user.id, email: user.email, admin: !!user.isAdmin });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, isAdmin: !!user.isAdmin } });
};

export const me: RequestHandler = (req, res) => {
  // @ts-ignore
  const userId = req.userId as string | undefined;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const u = users.get(userId);
  if (!u) return res.status(404).json({ error: "Not found" });
  res.json({ id: u.id, name: u.name, email: u.email, isAdmin: !!u.isAdmin });
};

export const updateProfile: RequestHandler = (req, res) => {
  // @ts-ignore
  const userId = req.userId as string | undefined;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const u = users.get(userId);
  if (!u) return res.status(404).json({ error: "Not found" });
  const { name, email } = req.body || {};
  if (name) u.name = String(name);
  if (email) u.email = String(email);
  users.set(u.id, u);
  res.json({ ok: true });
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  // @ts-ignore
  const userId = req.userId as string | undefined;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const u = users.get(userId);
  if (!u || !u.isAdmin) return res.status(403).json({ error: "Forbidden" });
  next();
};

export const _usersStore = users;
