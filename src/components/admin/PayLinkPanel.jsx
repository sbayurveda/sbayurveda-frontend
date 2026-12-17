import { useEffect, useState } from "react";
import { AlertTriangle, Copy, Link2, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { AdminAuthError, createPayLink, fetchPayLinkStatus, resolvePayIssue } from "../../api/adminApi";
import { formatMoney, isCod } from "../../utils/adminFormat";

const clock = (ms) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// The payment link of a COD order, and the warning when a payment through one
// came too late to be applied.
export default function PayLinkPanel({ order, onUpdated, onAuthError }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const link = order.payLink || {};
  const issue = order.payIssue?.paymentId && !order.payIssue.resolved ? order.payIssue : null;

  useEffect(() => {
    let cancelled = false;
    fetchPayLinkStatus()
      .then((d) => { if (!cancelled) setOn(d.on); })
      .catch((err) => { if (!cancelled && err instanceof AdminAuthError) onAuthError(err); });
    return () => { cancelled = true; };
  }, [onAuthError]);

  async function run(fn) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthError(err);
      else toast.error(err.message, { duration: 9000 });
    } finally {
      setBusy(false);
    }
  }

  const copy = () => run(async () => {
    const { url, order: updated } = await createPayLink(order.id);
    onUpdated(updated);
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Payment link copied.");
    } catch {
      toast(url, { duration: 15000 });
    }
  });

  const payable = on && isCod(order) && !order.isPaid && !order.trackingCode && ["processing", "on-hold"].includes(order.status);
  if (!issue && !payable) return null;
  const live = link.state === "open" && link.expires > Date.now();

  return (
    <div className="px-5 py-4 border-b border-slate-100">
      {issue && (
        <div className="bg-red-50 border border-red-300 rounded-lg p-3 text-sm text-red-800">
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle size={15} /> Customer paid {formatMoney(issue.amount)} online, but this order still collects cash
          </p>
          <p className="mt-1">{issue.reason}</p>
          <p className="mt-1">Refund payment <span className="font-mono text-xs">{issue.paymentId}</span> in Razorpay, or stop the courier from collecting cash.</p>
          <button
            disabled={busy}
            onClick={() => run(async () => onUpdated((await resolvePayIssue(order.id)).order))}
            className="mt-2 px-3 py-1.5 rounded-lg border border-red-300 bg-white font-semibold text-xs disabled:opacity-40"
          >
            I have dealt with this
          </button>
        </div>
      )}
      {payable && (
        <div className={issue ? "mt-3" : ""}>
          <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Pay online instead of COD</h3>
          <div className="flex items-center gap-3">
            <p className="text-sm text-slate-700 flex-1">
              {live
                ? <>Waiting for {formatMoney(link.amount)}. Works until {clock(link.expires)}.</>
                : link.id ? "The last link has expired. A new one will also be sent by SMS."
                  : "No link yet. Making one also sends it to the customer by SMS."}
            </p>
            <button onClick={copy} disabled={busy} className="btn-primary px-3 py-1.5 text-sm inline-flex items-center gap-1.5 shrink-0 disabled:opacity-40">
              {busy ? <Loader2 size={14} className="animate-spin" /> : live ? <Copy size={14} /> : <Link2 size={14} />}
              {live ? "Copy payment link" : "Make payment link"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
