import { RequestHandler } from "express";
import crypto from "crypto";
import { _usersStore, verify } from "./auth";

interface Donation {
  id: string;
  userId?: string;
  name: string;
  email: string;
  amount: number; // in smallest unit
  currency: string;
  causeId: string;
  causeName: string;
  message?: string;
  provider?: "stripe"|"razorpay"|"paypal"|"phonepe";
  status: "pending"|"completed"|"failed";
  createdAt: string;
  sessionId?: string;
  receiptUrl?: string;
}

interface Cause { id: string; name: string; description?: string; goal?: number; raised?: number; category?: string }

const causes: Cause[] = [
  { id: "edu", name: "Education for All", description: "Scholarships and school supplies", goal: 5000000, raised: 0, category: "Education" },
  { id: "health", name: "Healthcare Access", description: "Medical camps and supplies", goal: 4000000, raised: 0, category: "Health" },
  { id: "env", name: "Environment", description: "Tree plantation and cleanup", goal: 2500000, raised: 0, category: "Environment" },
  { id: "relief", name: "Disaster Relief", description: "Emergency response", goal: 6000000, raised: 0, category: "Relief" },
];

const donations: Donation[] = [];

function id(): string { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`; }

export const listCauses: RequestHandler = (_req, res) => {
  res.json({ causes });
};

export const createCause: RequestHandler = (req, res) => {
  const { id, name, description, goal, category } = req.body || {};
  if (!id || !name) return res.status(400).json({ error: "Missing fields" });
  if (causes.some(c=>c.id===id)) return res.status(409).json({ error: "ID exists" });
  const cause = { id: String(id), name: String(name), description: description?String(description):undefined, goal: goal?Number(goal):undefined, raised: 0, category: category?String(category):undefined };
  causes.push(cause);
  res.json({ cause });
};

export const updateCause: RequestHandler = (req, res) => {
  const id = String(req.params.id);
  const c = causes.find(x=>x.id===id);
  if (!c) return res.status(404).json({ error: "Not found" });
  const { name, description, goal, category } = req.body || {};
  if (name) c.name = String(name);
  if (description) c.description = String(description);
  if (goal !== undefined) c.goal = Number(goal);
  if (category) c.category = String(category);
  res.json({ cause: c });
};

export const initiateDonation: RequestHandler = async (req, res) => {
  const { name, email, amount, currency = "INR", causeId, message, provider = "stripe", recurring = "one_time", anonymous = false } = req.body || {};
  const cause = causes.find(c=>c.id===causeId);
  if (!name || !email || !amount || !cause) return res.status(400).json({ error: "Missing fields" });

  const auth = (req.headers.authorization||"").toString();
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const payload = token ? verify(token) : null;
  const userId = payload?.sub as string | undefined;
  const baseUrl = (() => {
    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol;
    const host = (req.headers["x-forwarded-host"] as string) || req.get("host");
    return `${proto}://${host}`;
  })();

  if (provider === "stripe" && process.env.STRIPE_SECRET_KEY) {
    try {
      const form = new URLSearchParams();
      const isSub = recurring !== "one_time";
      form.set("mode", isSub ? "subscription" : "payment");
      form.set("success_url", `${baseUrl}/?success=1&provider=stripe&session_id={CHECKOUT_SESSION_ID}`);
      form.set("cancel_url", `${baseUrl}/?canceled=1`);
      form.append("line_items[0][price_data][currency]", currency.toLowerCase());
      form.append("line_items[0][price_data][product_data][name]", `${cause.name} Donation`);
      form.append("line_items[0][price_data][unit_amount]", String(amount));
      if (isSub) form.append("line_items[0][price_data][recurring][interval]", recurring === "monthly" ? "month" : "year");
      form.append("line_items[0][quantity]", "1");
      form.append("metadata[name]", name);
      form.append("metadata[email]", email);
      form.append("metadata[causeId]", causeId);
      form.append("metadata[message]", message || "");

      const resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` , "Content-Type": "application/x-www-form-urlencoded"},
        body: form.toString(),
      });
      const session = await resp.json();
      if (!resp.ok) {
        return res.status(500).json({ error: session.error?.message || "Stripe error" });
      }
      const donation: Donation = { id: id(), userId, name: anonymous?"Anonymous":name, email, amount, currency, causeId, causeName: cause.name, message, provider: "stripe", status: "pending", createdAt: new Date().toISOString(), sessionId: session.id };
      donations.push(donation);
      return res.json({ paymentUrl: session.url });
    } catch (e: any) {
      return res.status(500).json({ error: e?.message || "Payment error" });
    }
  }

  // Demo fallback: record as completed without external provider
  const donation: Donation = { id: id(), userId, name: anonymous?"Anonymous":name, email, amount, currency, causeId, causeName: cause.name, message, provider, status: "completed", createdAt: new Date().toISOString() };
  donations.push(donation);
  const c = causes.find(c=>c.id===causeId); if (c) c.raised = (c.raised||0) + amount;
  res.json({ mode: "demo" });
};

export const confirmStripe: RequestHandler = async (req, res) => {
  const { session_id } = req.body || {};
  if (!process.env.STRIPE_SECRET_KEY) return res.status(400).json({ error: "Stripe not configured" });
  if (!session_id) return res.status(400).json({ error: "Missing session_id" });
  const d = donations.find(x=>x.sessionId===session_id);
  try {
    const resp = await fetch(`https://api.stripe.com/v1/checkout/sessions/${session_id}`, { headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` } });
    const session = await resp.json();
    if (session.payment_status === "paid" || session.status === "complete") {
      if (d) { d.status = "completed"; d.receiptUrl = `${baseUrl(req)}/api/donations/receipt/${d.id}`; const c = causes.find(x=>x.id===d.causeId); if (c) c.raised = (c.raised||0) + d.amount; }
      return res.json({ ok: true, donationId: d?.id });
    }
    return res.status(400).json({ error: "Payment not completed" });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "Stripe verify error" });
  }
};

export const receipt: RequestHandler = (req, res) => {
  const id = String(req.params.id);
  const d = donations.find(x=>x.id===id);
  if (!d) return res.status(404).send("Not found");
  const html = `<!doctype html><html><head><meta charset='utf-8'><title>Receipt ${d.id}</title><style>body{font-family:ui-sans-serif,system-ui;max-width:720px;margin:40px auto;padding:0 16px;} .box{border:1px solid #e5e7eb;border-radius:12px;padding:16px;} h1{font-size:20px;margin-bottom:8px} table{width:100%;border-collapse:collapse} td{padding:6px 0;border-bottom:1px solid #f1f5f9;} .muted{color:#64748b}</style></head><body><h1>Donation receipt</h1><div class='box'><table><tr><td>Receipt ID</td><td class='muted'>${d.id}</td></tr><tr><td>Date</td><td class='muted'>${new Date(d.createdAt).toLocaleString()}</td></tr><tr><td>Name</td><td class='muted'>${d.name}</td></tr><tr><td>Email</td><td class='muted'>${d.email}</td></tr><tr><td>Cause</td><td class='muted'>${d.causeName}</td></tr><tr><td>Amount</td><td class='muted'>${d.currency} ${(d.amount/100).toFixed(2)}</td></tr><tr><td>Status</td><td class='muted'>${d.status}</td></tr></table></div><p class='muted' style='margin-top:16px'>This is a system-generated receipt.</p></body></html>`;
  res.setHeader('Content-Type','text/html');
  res.send(html);
};

function baseUrl(req: any) {
  const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol;
  const host = (req.headers["x-forwarded-host"] as string) || req.get("host");
  return `${proto}://${host}`;
}

export const stats: RequestHandler = (_req, res) => {
  const total = donations.reduce((s,d)=>s+d.amount, 0);
  const donors = new Set(donations.map(d=>d.email)).size;
  res.json({ totalRaised: total, donations: donations.length, donors });
};

export const history: RequestHandler = (req, res) => {
  const auth = (req.headers.authorization||"").toString();
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const payload = token ? verify(token) : null;
  if (!payload?.sub) return res.status(401).json({ error: "Unauthorized" });
  const list = donations.filter(d=>d.userId===payload.sub).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  res.json({ donations: list });
};

export const _donationsStore = donations;
export const _causesStore = causes;
