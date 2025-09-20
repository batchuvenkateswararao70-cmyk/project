import { useEffect, useState } from "react";

interface Donation {
  id: string;
  amount: number;
  currency: string;
  causeId: string;
  causeName: string;
  status: "pending" | "completed" | "failed";
  createdAt: string;
  receiptUrl?: string;
}

interface Profile {
  name: string;
  email: string;
}

import MainLayout from "@/components/layout/MainLayout";

export default function Dashboard() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [profile, setProfile] = useState<Profile>({ name: "", email: "" });
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem("auth_token") ?? "";

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [meRes, histRes] = await Promise.all([
          fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } }),
          fetch("/api/donations/history", { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        if (meRes.ok) {
          const me = await meRes.json();
          setProfile({ name: me.name, email: me.email });
        }
        if (histRes.ok) {
          const h = (await histRes.json()) as { donations: Donation[] };
          setDonations(h.donations);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  const [saving, setSaving] = useState(false);
  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/profile/update", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(profile),
      });
    } finally {
      setSaving(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <h1 className="text-2xl font-bold mb-2">Sign in required</h1>
          <p className="text-muted-foreground">Please sign in from the homepage to access your dashboard.</p>
          <a className="inline-block mt-6 px-4 py-2 rounded-md bg-primary text-primary-foreground" href="/">Go to homepage</a>
        </div>
      </div>
    );
  }

  return (
    <MainLayout>
      <div className="min-h-screen px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Your Dashboard</h1>
        <p className="text-muted-foreground mt-1">View your donations and manage your profile</p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          <div className="lg:col-span-2">
            <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
              <div className="p-6 border-b"><h2 className="text-xl font-semibold">Donation history</h2></div>
              <div className="p-6">
                {loading ? (
                  <p className="text-muted-foreground">Loading...</p>
                ) : donations.length === 0 ? (
                  <p className="text-muted-foreground">No donations yet.</p>
                ) : (
                  <ul className="divide-y">
                    {donations.map((d) => (
                      <li key={d.id} className="py-4 flex items-center justify-between">
                        <div>
                          <p className="font-medium">{d.causeName}</p>
                          <p className="text-sm text-muted-foreground">{new Date(d.createdAt).toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{d.currency} {(d.amount / 100).toFixed(2)}</p>
                          <p className={`text-xs ${d.status === "completed" ? "text-green-600" : d.status === "failed" ? "text-red-600" : "text-amber-600"}`}>{d.status}</p>
                          {d.receiptUrl && (
                            <a href={d.receiptUrl} target="_blank" className="text-xs text-primary underline">Receipt</a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
          <div>
            <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
              <div className="p-6 border-b"><h2 className="text-xl font-semibold">Profile</h2></div>
              <form className="p-6 space-y-4" onSubmit={saveProfile}>
                <div>
                  <label className="block text-sm font-medium mb-1">Name</label>
                  <input value={profile.name} onChange={(e)=>setProfile(p=>({...p, name: e.target.value}))} className="w-full px-3 py-2 rounded-md border bg-background" required />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Email</label>
                  <input type="email" value={profile.email} onChange={(e)=>setProfile(p=>({...p, email: e.target.value}))} className="w-full px-3 py-2 rounded-md border bg-background" required />
                </div>
                <button disabled={saving} className="w-full px-4 py-2 rounded-md bg-primary text-primary-foreground disabled:opacity-60">{saving?"Saving...":"Save changes"}</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
