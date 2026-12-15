import { useEffect, useState } from "react";
import { Loader2, Truck, Printer } from "lucide-react";
import toast from "react-hot-toast";
import {
  AdminAuthError, bookCourier, fetchCourierLabel, fetchCourierRates, fetchCourierStatus,
} from "../../api/adminApi";
import { formatMoney, isCod } from "../../utils/adminFormat";

const inputCls =
  "w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/25";

const FIELDS = [
  ["weight", "Weight (kg)", "0.5"],
  ["length", "Length (cm)", "20"],
  ["breadth", "Breadth (cm)", "15"],
  ["height", "Height (cm)", "10"],
];

// The box is usually the same one; the weight never is. So the size is
// remembered and the weight has to be typed each time, because a wrong weight
// is billed back later as a discrepancy.
const SIZE_KEY = "sba-parcel-size";
function savedSize() {
  try {
    return { length: "", breadth: "", height: "", ...JSON.parse(localStorage.getItem(SIZE_KEY)) };
  } catch {
    return { length: "", breadth: "", height: "" };
  }
}

const BOOKABLE = ["processing", "on-hold", "shipped"];

export default function ShiprocketPanel({ order, onBooked, onAuthError }) {
  const [connected, setConnected] = useState(null);
  const [parcel, setParcel] = useState(() => ({ ...savedSize(), weight: "" }));
  const [couriers, setCouriers] = useState(null);
  const [chosen, setChosen] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchCourierStatus()
      .then((d) => { if (!cancelled) setConnected(d.connected); })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AdminAuthError) onAuthError(err);
        else setConnected(false);
      });
    return () => { cancelled = true; };
  }, [onAuthError]);

  async function run(kind, fn) {
    if (busy) return;
    setBusy(kind);
    try {
      await fn();
    } catch (err) {
      if (err instanceof AdminAuthError) onAuthError(err);
      else toast.error(err.message, { duration: 9000 });
    } finally {
      setBusy("");
    }
  }

  const getRates = () => run("rates", async () => {
    const { couriers: list } = await fetchCourierRates(order.id, parcel);
    const { length, breadth, height } = parcel;
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify({ length, breadth, height }));
    } catch { /* private window */ }
    setCouriers(list);
    setChosen(list.find((c) => c.recommended) || list[0] || null);
  });

  const book = () => run("book", async () => {
    const result = await bookCourier(order.id, parcel, chosen.id);
    toast.success(`Booked with ${result.courier || chosen.name}: ${result.awb}`);
    if (result.warning) toast(result.warning, { duration: 12000 });
    onBooked(result.order);
  });

  const printLabel = () => {
    // Opened on the click itself; a tab opened after the wait is blocked as a
    // pop-up.
    const tab = window.open("", "_blank");
    run("label", async () => {
      try {
        const { url } = await fetchCourierLabel(order.id);
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else window.location.href = url;
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  };

  const booked = Boolean(order.shiprocket?.shipmentId && order.trackingCode);
  if (!connected) {
    if (connected === null || !BOOKABLE.includes(order.status)) return null;
    return (
      <div className="px-5 py-3 border-b border-slate-100 text-xs text-slate-400">
        Shiprocket is not connected yet.
      </div>
    );
  }
  if (!booked && (order.trackingCode || !BOOKABLE.includes(order.status))) return null;

  return (
    <div className="px-5 py-4 border-b border-slate-100">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2.5">Shiprocket</h3>

      {booked ? (
        <>
          <p className="text-sm text-slate-700">
            {order.carrierName} · <span className="font-mono text-xs">{order.trackingCode}</span>
          </p>
          <p className="text-xs text-slate-500 mt-0.5">{order.shiprocket.status || "Booked"}</p>
          <button
            onClick={printLabel}
            disabled={Boolean(busy)}
            className="btn-primary w-full mt-2.5 py-1.5 text-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            {busy === "label" ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Print shipping label
          </button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-2">
            {FIELDS.map(([name, label, hint]) => (
              <label key={name} className="block">
                <span className="block text-[11px] font-semibold text-slate-500 mb-1">{label}</span>
                <input
                  type="number" min="0" step="any" inputMode="decimal"
                  value={parcel[name]}
                  placeholder={hint}
                  disabled={Boolean(busy)}
                  onChange={(e) => {
                    setParcel((p) => ({ ...p, [name]: e.target.value }));
                    // The prices shown were for a different parcel.
                    setCouriers(null);
                    setChosen(null);
                  }}
                  className={inputCls}
                />
              </label>
            ))}
          </div>

          {couriers === null ? (
            <button
              onClick={getRates}
              disabled={Boolean(busy) || FIELDS.some(([f]) => !(Number(parcel[f]) > 0))}
              className="btn-primary w-full mt-2.5 py-1.5 text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {busy === "rates" ? <Loader2 size={14} className="animate-spin" /> : <Truck size={14} />}
              Show courier prices
            </button>
          ) : couriers.length === 0 ? (
            <p className="mt-2.5 text-sm text-red-600">No courier delivers this parcel to that pin code.</p>
          ) : (
            <>
              <div className="mt-2.5 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
                {couriers.map((c) => (
                  <label key={c.id} className="flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio" name="courier" className="accent-ayur-green"
                      checked={chosen?.id === c.id}
                      disabled={Boolean(busy)}
                      onChange={() => setChosen(c)}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-slate-800 truncate">{c.name}</span>
                      <span className="block text-[11px] text-slate-400">
                        {[c.days && `${c.days} days`, c.rating && `rated ${c.rating}`, c.recommended && "recommended"]
                          .filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="font-semibold text-slate-800">{formatMoney(c.price)}</span>
                  </label>
                ))}
              </div>
              <button
                onClick={book}
                disabled={!chosen || Boolean(busy)}
                className="btn-primary w-full mt-2.5 py-1.5 text-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                {busy === "book" ? <Loader2 size={14} className="animate-spin" /> : <Truck size={14} />}
                {chosen ? `Book ${chosen.name} for ${formatMoney(chosen.price)}` : "Choose a courier"}
              </button>
              <p className="text-[10px] text-slate-400 mt-1.5">
                Paid from your Shiprocket wallet.{" "}
                {isCod(order) && !order.isPaid
                  ? `The courier will collect ${formatMoney(order.total)} in cash.`
                  : "Already paid: the courier collects nothing."}
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
