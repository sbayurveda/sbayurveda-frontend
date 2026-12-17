import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { AdminAuthError, fetchSmsStatus, sendDelayedSms } from "../../api/adminApi";

const LABELS = { confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", delayed: "Delayed" };
const DELAYABLE = ["processing", "on-hold", "shipped"];

// Which texts the customer has had, and the one that is sent by hand.
export default function SmsPanel({ order, onUpdated, onAuthError }) {
  const [on, setOn] = useState(false);
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);
  const sent = order.smsSent || [];

  useEffect(() => {
    let cancelled = false;
    fetchSmsStatus()
      .then((d) => { if (!cancelled) setOn(d.orderUpdates); })
      .catch((err) => { if (!cancelled && err instanceof AdminAuthError) onAuthError(err); });
    return () => { cancelled = true; };
  }, [onAuthError]);

  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { order: updated } = await sendDelayedSms(order.id, Number(days));
      onUpdated(updated);
      toast.success("Delay SMS sent.");
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthError(err);
      else toast.error(err.message, { duration: 9000 });
    } finally {
      setBusy(false);
    }
  }

  const canDelay = on && DELAYABLE.includes(order.status) && !sent.includes("delayed");
  if (!sent.length && !canDelay) return null;

  return (
    <div className="px-5 py-4 border-b border-slate-100">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">SMS</h3>
      {sent.length > 0 && (
        <p className="text-sm text-slate-700">Sent: {sent.map((k) => LABELS[k] || k).join(", ")}</p>
      )}
      {canDelay && (
        <form onSubmit={send} className="flex items-center gap-2 mt-2 text-sm text-slate-600">
          Delayed, will arrive in
          <input
            type="number" min="1" max="30" required value={days} onChange={(e) => setDays(e.target.value)}
            aria-label="Days until delivery"
            className="w-16 border border-slate-200 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/25"
          />
          days
          <button disabled={busy || !days} className="btn-primary ml-auto px-3 py-1.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-40">
            {busy && <Loader2 size={14} className="animate-spin" />} Send SMS
          </button>
        </form>
      )}
    </div>
  );
}
