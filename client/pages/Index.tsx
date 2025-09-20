import { useEffect, useMemo, useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import DonationForm from "@/components/DonationForm";

export default function Index() {
  const [banner, setBanner] = useState<string | null>(null);

  // Handle Stripe success redirect
  useEffect(()=>{
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "1" && params.get("provider") === "stripe") {
      const session_id = params.get("session_id");
      if (session_id) {
        (async () => {
          try {
            const r = await fetch("/api/donations/confirm", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id }) });
            if (!r.ok) throw new Error("confirm failed");
            await r.json().catch(()=>null);
            setBanner("Thank you! Your donation was successful.");
          } catch {
            setBanner("Payment confirmed, but we couldn't verify the session. If funds were captured, your receipt will appear in the dashboard shortly.");
          } finally {
            window.history.replaceState({}, "", "/");
          }
        })();
      }
    } else if (params.get("canceled") === "1") {
      setBanner("Payment canceled. You can try again anytime.");
      window.history.replaceState({}, "", "/");
    }
  }, []);

  return (
    <MainLayout>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(1200px_600px_at_50%_-10%,_hsl(var(--primary)/0.15),_transparent_60%)]" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12">
          {banner && (
            <div className="mb-6 rounded-lg border bg-green-50 text-green-800 px-4 py-3">{banner}</div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-flex items-center gap-2 text-xs font-medium px-2.5 py-1.5 rounded-full bg-accent text-accent-foreground">Give with confidence</span>
              <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">Donate to meaningful causes in seconds</h1>
              <p className="mt-4 text-muted-foreground max-w-xl">Support education, healthcare, environment, and disaster relief. Secure checkout via Stripe, Razorpay, PayPal or UPI. Track donations in your personal dashboard.</p>
              <div className="mt-6 flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2"><div className="h-5 w-5 rounded-full bg-green-500"/><span>PCI-compliant payments</span></div>
                <div className="flex items-center gap-2"><div className="h-5 w-5 rounded-full bg-blue-500"/><span>100% transparent</span></div>
              </div>
            </div>
            <div>
              <div className="rounded-2xl border bg-card text-card-foreground shadow-lg p-6">
                <h2 className="text-xl font-semibold mb-4">Make a donation</h2>
                <DonationForm />
                <p className="mt-4 text-xs text-muted-foreground">By donating you agree to our terms and privacy policy.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h3 className="text-2xl font-bold tracking-tight">Featured causes</h3>
        <CausesGrid />
      </section>

      <section className="container mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h4 className="text-2xl font-bold">Manage your donations</h4>
            <p className="text-primary-foreground/90 mt-1">Create an account to view history, download receipts, and update your profile.</p>
          </div>
          <a href="/dashboard" className="px-4 py-2 rounded-md bg-white text-foreground font-medium">Go to dashboard</a>
        </div>
      </section>
    </MainLayout>
  );
}

function CausesGrid() {
  const [causes, setCauses] = useState<{id:string; name:string; description?:string; goal?: number; raised?: number; category?: string}[]>([]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  useEffect(()=>{ (async()=>{ try { const r = await fetch("/api/causes", { credentials: "include" }); const d = await r.json(); setCauses(d.causes||[]);} catch { setCauses([]);} })(); }, []);
  const cats = Array.from(new Set(["all", ...causes.map(c=>c.category||"").filter(Boolean)]));
  const filtered = causes.filter(c=> (cat==="all" || c.category===cat) && (c.name.toLowerCase().includes(q.toLowerCase()) || (c.description||"").toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="mt-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <input value={q} onChange={(e)=>setQ(e.target.value)} className="flex-1 px-3 py-2 rounded-md border bg-background" placeholder="Search causes..." />
        <select value={cat} onChange={(e)=>setCat(e.target.value)} className="px-3 py-2 rounded-md border bg-background w-full sm:w-auto">
          {cats.map(x=> <option key={x} value={x}>{x.charAt(0).toUpperCase()+x.slice(1)}</option>)}
        </select>
      </div>
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {filtered.map(c=> (
          <div key={c.id} className="rounded-xl border p-5 bg-card text-card-foreground">
            <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-primary to-accent mb-3" />
            <p className="font-semibold">{c.name}</p>
            <p className="text-sm text-muted-foreground mt-1">{c.description}</p>
            {typeof c.goal === 'number' && (
              <div className="mt-4">
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${Math.min(100, Math.round(((c.raised||0)/(c.goal||1))*100))}%` }} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{((c.raised||0)/100).toFixed(2)} / {(c.goal/100).toFixed(2)} ({Math.min(100, Math.round(((c.raised||0)/(c.goal||1))*100))}%)</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
