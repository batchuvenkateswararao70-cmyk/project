import { useEffect, useState } from "react";
import Chatbot from "@/components/Chatbot";

function AuthModal({ open, onClose, mode }: { open: boolean; onClose: ()=>void; mode: "login"|"register" }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(()=>{ if (!open) { setName(""); setEmail(""); setPassword(""); } }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password })
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Failed");
      localStorage.setItem("auth_token", data.token);
      onClose();
      window.location.reload();
    } finally { setLoading(false); }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl border bg-card text-card-foreground shadow-xl">
        <div className="p-6 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold">{mode === "login" ? "Sign in" : "Create account"}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">✕</button>
        </div>
        <form className="p-6 space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <div>
              <label className="block text-sm font-medium mb-1">Name</label>
              <input value={name} onChange={(e)=>setName(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" required />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" required />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} className="w-full px-3 py-2 rounded-md border bg-background" required />
          </div>
          <button disabled={loading} className="w-full px-4 py-2 rounded-md bg-primary text-primary-foreground disabled:opacity-60">{loading?"Please wait...":(mode === "login"?"Sign in":"Create account")}</button>
        </form>
      </div>
    </div>
  );
}

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<{name:string; email:string} | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const token = typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;

  useEffect(()=>{
    if (token) {
      fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` }})
        .then(r=>r.ok?r.json():null).then((d)=>{ if (d) setMe(d); });
    }
  }, [token]);

  const signOut = () => { localStorage.removeItem("auth_token"); setMe(null); window.location.href = "/"; };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-background/80 bg-background/70 border-b">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="/" className="inline-flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-gradient-to-br from-primary to-accent" />
            <span className="font-extrabold tracking-tight text-lg">Kindly</span>
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <a className="hover:text-foreground text-muted-foreground" href="/">Home</a>
            <a className="hover:text-foreground text-muted-foreground" href="/dashboard">Dashboard</a>
          </nav>
          <div className="flex items-center gap-3">
            {me ? (
              <>
                <span className="hidden sm:block text-sm text-muted-foreground">{me.name}</span>
                <a href="/dashboard" className="px-3 py-2 rounded-md border hover:bg-accent hover:text-accent-foreground">Dashboard</a>
                <button onClick={signOut} className="px-3 py-2 rounded-md bg-primary text-primary-foreground">Sign out</button>
              </>
            ) : (
              <>
                <button onClick={()=>setShowLogin(true)} className="px-3 py-2 rounded-md border hover:bg-accent hover:text-accent-foreground">Sign in</button>
                <button onClick={()=>setShowRegister(true)} className="px-3 py-2 rounded-md bg-primary text-primary-foreground">Create account</button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Chatbot */}
      <Chatbot />

      <footer className="border-t mt-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 text-sm text-muted-foreground flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>© {new Date().getFullYear()} Kindly. All rights reserved.</p>
          <p>Secure payments via Stripe, Razorpay, PayPal (configurable).</p>
        </div>
      </footer>

      <AuthModal open={showLogin} onClose={()=>setShowLogin(false)} mode="login" />
      <AuthModal open={showRegister} onClose={()=>setShowRegister(false)} mode="register" />
    </div>
  );
}
