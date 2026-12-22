import { useEffect, useRef, useState } from "react";
import { Loader2, Minus, Plus, Search, Trash2, X, AlertTriangle, Copy } from "lucide-react";
import toast from "react-hot-toast";
import { AdminAuthError, fetchCatalogue, previewOrderItems, saveOrderItems } from "../../api/adminApi";
import { formatMoney } from "../../utils/adminFormat";

const toLines = (order) => order.lineItems.map((li) => ({ key: `l${li.id}`, lineId: li.id, name: li.name, qty: li.qty, unit: li.qty ? (li.total + li.totalTax) / li.qty : 0 }));
const payloadOf = (lines) => lines.map((l) => (l.lineId != null ? { lineId: l.lineId, qty: l.qty } : { productId: l.productId, qty: l.qty }));

function ProductSearch({ onPick, onAuthError }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return undefined; }
    let cancelled = false;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const d = await fetchCatalogue({ q: q.trim(), perPage: 8 });
        if (!cancelled) setFound(d.products || []);
      } catch (err) {
        if (err instanceof AdminAuthError) onAuthError(err);
      } finally {
        if (!cancelled) setBusy(false);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, onAuthError]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2">
        <Search size={15} className="text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a product: type its name" className="flex-1 text-sm outline-none" />
        {busy && <Loader2 size={14} className="animate-spin text-slate-400" />}
      </div>
      {found.length > 0 && (
        <ul className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {found.map((p) => {
            const out = p.stockStatus === "outofstock";
            const price = p.salePrice || p.price || p.regularPrice;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={out}
                  onClick={() => { onPick(p); setQ(""); setFound([]); }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50 flex justify-between gap-3"
                >
                  <span className="min-w-0 truncate">{p.name}</span>
                  <span className="shrink-0 text-slate-500">{out ? "Out of stock" : formatMoney(price)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Change quantities, remove items or add products, see the new total, then save.
export default function OrderItemsEditor({ order, onClose, onSaved, onAuthError }) {
  const [lines, setLines] = useState(() => toLines(order));
  const [preview, setPreview] = useState(null);
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);
  const ask = useRef(0);

  const changed = JSON.stringify(payloadOf(lines)) !== JSON.stringify(payloadOf(toLines(order)));

  useEffect(() => {
    if (!changed || !lines.length) { setPreview(null); setProblem(""); return undefined; }
    const n = ++ask.current;
    const t = setTimeout(async () => {
      setChecking(true);
      try {
        const p = await previewOrderItems(order.id, payloadOf(lines));
        if (n === ask.current) { setPreview(p); setProblem(""); }
      } catch (err) {
        if (err instanceof AdminAuthError) onAuthError(err);
        else if (n === ask.current) { setPreview(null); setProblem(err.message); }
      } finally {
        if (n === ask.current) setChecking(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [lines, changed, order.id, onAuthError]);

  const setQty = (key, qty) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(99, qty)) } : l)));
  const remove = (key) => setLines((ls) => ls.filter((l) => l.key !== key));
  const add = (p) => setLines((ls) => {
    const there = ls.find((l) => l.productId === p.id || order.lineItems.some((li) => li.id === l.lineId && li.productId === p.id));
    if (there) return ls.map((l) => (l === there ? { ...l, qty: Math.min(99, l.qty + 1) } : l));
    return [...ls, { key: `p${p.id}`, productId: p.id, name: p.name, qty: 1, unit: Number(p.salePrice || p.price || p.regularPrice || 0), added: true }];
  });

  async function save() {
    const what = preview && order.isPaid
      ? preview.difference < 0 ? `\n\nYou will need to refund ${formatMoney(-preview.difference)} in Razorpay.`
        : preview.difference > 0 ? `\n\nThe customer will get an SMS link to pay ${formatMoney(preview.difference)} extra.` : ""
      : "";
    if (!window.confirm(`Save the changed items on order #${order.number}?${what}`)) return;
    setSaving(true);
    try {
      const r = await saveOrderItems(order.id, payloadOf(lines));
      onSaved(r.order);
      setDone(r);
      if (r.topUpError) toast.error(r.topUpError, { duration: 12000 });
      else toast.success(`Order #${order.number} updated: ${formatMoney(r.oldTotal)} → ${formatMoney(r.newTotal)}`);
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthError(err);
      else toast.error(err.message, { duration: 9000 });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={`Edit items of order ${order.number}`}>
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <p className="font-semibold text-slate-800">Edit items · #{order.number}</p>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-full hover:bg-slate-100"><X size={18} /></button>
        </div>

        {done ? (
          <div className="p-5 space-y-3 text-sm">
            <p className="text-slate-700">Saved. Total {formatMoney(done.oldTotal)} → <b>{formatMoney(done.newTotal)}</b>.</p>
            {done.refundDue > 0 && (
              <p className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-amber-900">
                <b>Refund {formatMoney(done.refundDue)}</b> to the customer in Razorpay → Transactions → Payments
                {done.paymentId && <> (payment <span className="font-mono">{done.paymentId}</span>)</>} → Refund. It is also written in the order notes.
              </p>
            )}
            {done.topUp && (
              <div className="rounded-lg bg-sky-50 border border-sky-200 p-3 text-sky-900">
                <p><b>Customer to pay {formatMoney(done.topUp.amount)} extra.</b> {done.topUp.texted ? "Razorpay has sent them the link by SMS." : "No mobile number to text it to: send the link yourself."}</p>
                <button onClick={() => navigator.clipboard?.writeText(done.topUp.url).then(() => toast.success("Link copied"))} className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800"><Copy size={13} /> Copy link</button>
              </div>
            )}
            {done.topUpError && <p className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-800">{done.topUpError}</p>}
            {!order.isPaid && <p className="text-slate-500">Cash to collect on delivery is now {formatMoney(done.newTotal)}.</p>}
            <button onClick={onClose} className="w-full rounded-lg bg-slate-800 text-white py-2.5 font-semibold">Done</button>
          </div>
        ) : (
          <>
            <div className="p-5 space-y-3 overflow-y-auto">
              <ul className="space-y-2">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-center gap-3 text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-800 truncate">{l.name}{l.added && <span className="ml-1.5 text-[11px] font-semibold text-emerald-700">NEW</span>}</p>
                      <p className="text-xs text-slate-400">{formatMoney(l.unit)} each</p>
                    </div>
                    <div className="flex items-center border border-slate-200 rounded-lg">
                      <button onClick={() => setQty(l.key, l.qty - 1)} disabled={l.qty <= 1} aria-label="Less" className="p-1.5 disabled:opacity-30"><Minus size={14} /></button>
                      <span className="w-7 text-center">{l.qty}</span>
                      <button onClick={() => setQty(l.key, l.qty + 1)} aria-label="More" className="p-1.5"><Plus size={14} /></button>
                    </div>
                    <button onClick={() => remove(l.key)} disabled={lines.length <= 1} aria-label={`Remove ${l.name}`} className="p-1.5 text-red-500 disabled:opacity-30"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
              <ProductSearch onPick={add} onAuthError={onAuthError} />

              {problem && <p className="flex gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800"><AlertTriangle size={16} className="shrink-0 mt-0.5" />{problem}</p>}
              {preview && (
                <div className="rounded-lg bg-slate-50 p-3 text-sm space-y-1">
                  <div className="flex justify-between text-slate-500"><span>Items</span><span>{formatMoney(preview.items)}</span></div>
                  {preview.discount > 0 && <div className="flex justify-between text-slate-500"><span>Discount</span><span>−{formatMoney(preview.discount)}</span></div>}
                  <div className="flex justify-between text-slate-500"><span>Delivery</span><span>{preview.delivery ? formatMoney(preview.delivery) : "Free"}</span></div>
                  {preview.fees > 0 && <div className="flex justify-between text-slate-500"><span>COD fee</span><span>{formatMoney(preview.fees)}</span></div>}
                  <div className="flex justify-between font-semibold text-slate-800 border-t border-slate-200 pt-1"><span>New total</span><span>{formatMoney(preview.total)} <span className="font-normal text-slate-400">(was {formatMoney(preview.oldTotal)})</span></span></div>
                  {order.isPaid && preview.difference < 0 && <p className="text-amber-800 pt-1">Paid order: you will refund {formatMoney(-preview.difference)} in Razorpay.</p>}
                  {order.isPaid && preview.difference > 0 && <p className="text-sky-800 pt-1">Paid order: the customer gets an SMS link to pay {formatMoney(preview.difference)} extra.</p>}
                  {!order.isPaid && <p className="text-slate-500 pt-1">Cash on delivery: the courier collects the new total.</p>}
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-slate-100 flex gap-2">
              <button onClick={save} disabled={!changed || !preview || checking || saving} className="flex-1 rounded-lg bg-emerald-700 text-white py-2.5 text-sm font-semibold disabled:opacity-40 inline-flex items-center justify-center gap-2">
                {(saving || checking) && <Loader2 size={15} className="animate-spin" />} {saving ? "Saving…" : "Save changes"}
              </button>
              <button onClick={onClose} className="px-4 py-2.5 text-sm font-semibold text-slate-600 rounded-lg hover:bg-slate-50">Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
