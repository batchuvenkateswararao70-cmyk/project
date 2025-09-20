import { useEffect, useMemo, useState } from "react";

interface Cause { id: string; name: string; description?: string }

export default function DonationForm({ onInitiated }: { onInitiated?: (url: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState<string>("");
  const [causeId, setCauseId] = useState<string>("");
  const [message, setMessage] = useState("");
  const [causes, setCauses] = useState<Cause[]>([]);
  const [processing, setProcessing] = useState(false);
  const [provider, setProvider] = useState<"stripe"|"razorpay"|"paypal">("stripe");
  const [recurring, setRecurring] = useState<"one_time"|"monthly"|"yearly">("one_time");
  const [currency, setCurrency] = useState<string>("INR");
  const [anonymous, setAnonymous] = useState(false);

  const token = localStorage.getItem("auth_token");

  useEffect(() => {
    (async()=>{
      try {
        const r = await fetch("/api/causes", { credentials: "include" });
        const d = await r.json();
        setCauses(d.causes||[]);
        if (d.causes?.length && !causeId) setCauseId(d.causes[0].id);
      } catch { setCauses([]); }
    })();
    if (token) {
      (async()=>{
        try {
          const r = await fetch("/api/auth/me", { credentials: "include", headers: { Authorization: `Bearer ${token}` }});
          if (r.ok) { const me = await r.json(); setName(me.name||""); setEmail(me.email||""); }
        } catch {}
      })();
    }
  }, [token]);

  const valid = useMemo(()=>{
    const v = parseFloat(amount);
    return (anonymous || name.trim()) && (anonymous || email.includes("@")) && v>0 && causeId;
  }, [name,email,amount,causeId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setProcessing(true);
    try {
      const res = await fetch("/api/donations/initiate", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token? { Authorization: `Bearer ${token}`}: {}) },
        body: JSON.stringify({ name, email, amount: Math.round(parseFloat(amount)*100), currency, causeId, message, provider, recurring, anonymous })
      });
      const data = await res.json().catch(()=>({ error: "network" }));
      if (res.ok && data.paymentUrl) {
        onInitiated?.(data.paymentUrl);
        window.location.href = data.paymentUrl;
      } else if (res.ok && data.mode === "demo") {
        onInitiated?.("/");
        alert("Demo payment: provider not configured. Donation recorded as completed.");
      } else {
        alert(data.error || "Unable to start payment. Please try again.");
      }
    } catch {
      alert("Network error. Please check your connection and try again.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Name</label>
          <input value={name} onChange={(e)=>setName(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" required={!anonymous} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" required={!anonymous} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Amount ({currency})</label>
          <input inputMode="decimal" value={amount} onChange={(e)=>setAmount(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" placeholder="1000" required />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Currency</label>
          <select value={currency} onChange={(e)=>setCurrency(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background">
            {['INR','USD','EUR','GBP'].map(c=> (<option key={c} value={c}>{c}</option>))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Cause</label>
          <select value={causeId} onChange={(e)=>setCauseId(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background">
            {causes.map(c=> (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium mb-1">Payment</label>
          <select value={provider} onChange={(e)=>setProvider(e.target.value as any)} className="w-full px-3 py-2 rounded-md border bg-background">
            <option value="stripe">Stripe</option>
            <option value="razorpay">Razorpay</option>
            <option value="paypal">PayPal</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Frequency</label>
          <select value={recurring} onChange={(e)=>setRecurring(e.target.value as any)} className="w-full px-3 py-2 rounded-md border bg-background">
            <option value="one_time">One-time</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </div>
        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={anonymous} onChange={(e)=>setAnonymous(e.target.checked)} /> Donate anonymously</label>
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Message (optional)</label>
        <textarea value={message} onChange={(e)=>setMessage(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background min-h-[80px]" />
      </div>
      <button disabled={!valid || processing} className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:opacity-60">
        {processing? (recurring!=="one_time"?"Starting subscription...":"Processing...") : (recurring!=="one_time"?"Start recurring donation":"Donate now")}
      </button>
      <p className="text-xs text-muted-foreground">Supports Stripe, Razorpay, PayPal. Recurring via Stripe when configured. Multi-currency checkout where supported.</p>
    </form>
  );
}
