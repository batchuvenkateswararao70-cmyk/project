import { useEffect, useRef, useState } from "react";

interface Message { role: "bot"|"user"; text: string }

const QUICK = [
  "How do I donate?",
  "What payment methods are supported?",
  "How do I get a receipt?",
  "Show stats",
  "How to make recurring donations?",
];

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: "bot", text: "Hi! I'm here to help with donations, payments, and causes. Ask me anything." },
  ]);
  const [input, setInput] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(()=>{ if (open) setTimeout(()=>boxRef.current?.scrollTo({ top: 999999, behavior: 'smooth' }), 0); }, [messages, open]);

  const send = async (q: string) => {
    const text = q.trim() || input.trim();
    if (!text) return;
    setMessages(m=>[...m, { role: "user", text }]);
    setInput("");
    const lower = text.toLowerCase();
    if (lower.includes("how") && lower.includes("donate")) {
      reply("Use the donation form on the home page: choose a cause, amount, and payment method. You'll be redirected to a secure checkout.");
    } else if (lower.includes("payment") || lower.includes("methods") || lower.includes("supported")) {
      reply("We support Stripe, Razorpay, and PayPal. Multi-currency is available where supported. You can also set up monthly or yearly donations.");
    } else if (lower.includes("receipt")) {
      reply("After a successful payment, a downloadable receipt is generated in your dashboard under Donation history.");
    } else if (lower.includes("recurring") || lower.includes("monthly") || lower.includes("yearly")) {
      reply("Select 'Frequency' as Monthly or Yearly in the donation form. This uses Stripe subscriptions when configured.");
    } else if (lower.includes("stats") || lower.includes("total") || lower.includes("raised")) {
      const s = await fetch('/api/stats', { credentials: 'include' }).then(r=>r.json()).catch(()=>null);
      if (s) reply(`Raised ${formatAmount(s.totalRaised)} across ${s.donations} donations from ${s.donors} donors.`);
      else reply("Stats are currently unavailable.");
    } else {
      reply("I can help with donations, payment methods, receipts, recurring donations, and stats. Try 'Show stats'.");
    }
  };

  const reply = (text: string) => setMessages(m=>[...m, { role: "bot", text }]);
  const formatAmount = (cents: number) => `INR ${(cents/100).toFixed(2)}`;

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-[320px] sm:w-[360px] rounded-xl border bg-card text-card-foreground shadow-xl overflow-hidden">
          <div className="px-4 py-2 border-b bg-gradient-to-r from-primary/10 to-accent/10 flex items-center justify-between">
            <div className="font-semibold">Kindly Assistant</div>
            <button className="text-sm text-muted-foreground" onClick={()=>setOpen(false)}>–</button>
          </div>
          <div ref={boxRef} className="h-64 overflow-y-auto p-3 space-y-2">
            {messages.map((m,i)=> (
              <div key={i} className={m.role==='bot'?"text-sm p-2 rounded-md bg-accent text-accent-foreground":"text-sm p-2 rounded-md bg-secondary"}>{m.text}</div>
            ))}
          </div>
          <div className="px-3 py-2 border-t">
            <div className="flex gap-2 flex-wrap mb-2">
              {QUICK.map(q=> (
                <button key={q} onClick={()=>send(q)} className="text-xs px-2 py-1 rounded-full border hover:bg-accent hover:text-accent-foreground">{q}</button>
              ))}
            </div>
            <form onSubmit={(e)=>{e.preventDefault(); send("");}} className="flex items-center gap-2">
              <input value={input} onChange={(e)=>setInput(e.target.value)} className="flex-1 px-3 py-2 rounded-md border bg-background" placeholder="Ask about donations, payments..." />
              <button className="px-3 py-2 rounded-md bg-primary text-primary-foreground">Send</button>
            </form>
          </div>
        </div>
      )}
      <button onClick={()=>setOpen(o=>!o)} className="h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center">
        {open?"✕":"💬"}
      </button>
    </div>
  );
}
