import { useCallback, useEffect, useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import {
  getAdminSession, clearAdminSession, isAdminApiConfigured, AdminAuthError, fetchPayLinkReport, fetchReminderReport,
} from "../api/adminApi";
import AdminLogin from "../components/admin/AdminLogin";
import AdminShell from "../components/admin/AdminShell";
import { formatMoney } from "../utils/adminFormat";
import { useSeo } from "../utils/useSeo";

const RANGES = [["Today", 1], ["7 days", 7], ["30 days", 30], ["90 days", 90]];
const RESULT = {
  paid: ["Paid online", "bg-green-50 text-green-700 border-green-200"],
  waiting: ["Waiting", "bg-amber-50 text-amber-700 border-amber-200"],
  notPaid: ["Stayed COD", "bg-slate-100 text-slate-600 border-slate-200"],
  toCheck: ["Check payment", "bg-red-50 text-red-700 border-red-300"],
};

// Days are India's, whatever the computer's own clock is set to.
const IST_MS = 5.5 * 60 * 60 * 1000;
const day = (back) => new Date(Date.now() + IST_MS - back * 86400000).toISOString().slice(0, 10);
const when = (ms) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dayLabel = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const percent = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "—");

function Tile({ label, value, note }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
      <p className="text-[11px] text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-900 mt-0.5">{value}</p>
      {note && <p className="text-[11px] text-slate-500 mt-0.5">{note}</p>}
    </div>
  );
}

function Card({ title, note, head, children }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl">
      <header className="px-4 py-3 border-b border-slate-100">
        <h2 className="text-[13.5px] font-semibold">{title}</h2>
        {note && <p className="text-[11px] text-slate-500 mt-0.5">{note}</p>}
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px] tabular-nums">
          <thead>
            <tr className="text-left text-[11px] text-slate-500 border-b border-slate-100">
              {head.map((h, i) => <th key={h} className={`px-4 py-2 font-medium whitespace-nowrap ${i ? "text-right" : ""}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  );
}

const CAMPAIGN = { reorder: "Reorder SMS", checkout_reminder: "Finish-your-order SMS" };

function AdsSection({ ads, all }) {
  return (
    <>
      <h2 className="text-[15px] font-semibold text-slate-900">Google Ads</h2>
      <p className="text-[12px] text-slate-500 -mt-2">Your own count of orders that began with a click on a Google ad. Google&apos;s count can be higher, because it also includes people who clicked an ad and came back later another way.</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Tile label="Orders from ads" value={ads.orders} note="not counting cancelled or refunded" />
        <Tile label="Sales from ads" value={formatMoney(ads.value)} />
        <Tile label="Share of all orders" value={percent(ads.orders, all)} note={`${ads.orders} of ${all} orders`} />
        <Tile label="Cancelled or refunded" value={ads.cancelled} note="orders that came from ads" />
      </div>
    </>
  );
}

function RemindersSection({ r }) {
  const td = "px-4 py-2 text-right whitespace-nowrap";
  const off = Object.keys(CAMPAIGN).filter((k) => !r.on?.[k]);
  const sms = (k) => {
    const c = r[k];
    return <Tile key={k} label={CAMPAIGN[k]} value={`${c.orders} order${c.orders === 1 ? "" : "s"}`}
      note={r.on?.[k] ? `${c.texts} sent · ${percent(c.orders, c.texts)} ordered · ${formatMoney(c.value)}` : "Off: waiting for the Jio template"} />;
  };
  return (
    <>
      <h2 className="text-[15px] font-semibold text-slate-900">Reminders and bought together</h2>
      {off.length > 0 && (
        <p className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-[12.5px] text-amber-900">
          {off.map((k) => CAMPAIGN[k]).join(" and ")} {off.length > 1 ? "are" : "is"} switched off until Jio approves the SMS wording and its template id is added in Hostinger.
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {sms("reorder")}
        {sms("checkout_reminder")}
        <Tile label="Bought together: Add all" value={r.together.taps} note="taps on product pages" />
        <Tile label="Orders paid online" value={percent(r.payment.online, r.payment.orders)} note={`${r.payment.online} of ${r.payment.orders} orders, with "Save ₹36" shown`} />
      </div>
      {r.rows.length > 0 && (
        <Card title="Orders from reminder SMS" note="Customers who arrived through a reminder link" head={["Order", "Customer", "From", "Day", "Total", "Paid"]}>
          {r.rows.map((o) => (
            <tr key={o.id} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-2 font-semibold">#{o.number}</td>
              <td className={td}>{o.name || "—"}</td><td className={td}>{CAMPAIGN[o.campaign]}</td>
              <td className={td}>{dayLabel(o.day)}</td><td className={td}>{formatMoney(o.total)}</td><td className={td}>{o.online ? "Online" : "COD"}</td>
            </tr>
          ))}
        </Card>
      )}
    </>
  );
}

export default function AdminCampaigns() {
  useSeo({ title: "Campaigns — Admin", path: "/admin/campaigns", noindex: true });

  const [session, setSession] = useState(getAdminSession);
  const [span, setSpan] = useState(30);
  const [report, setReport] = useState(null);
  const [reminders, setReminders] = useState(null);
  const [loading, setLoading] = useState(false);

  const onAuthError = useCallback((err) => {
    clearAdminSession(); setSession(null); toast.error(err.message);
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setLoading(true);
    const range = { from: day(span - 1), to: day(0) };
    Promise.all([fetchPayLinkReport(range), fetchReminderReport(range).catch(() => null)])
      .then(([r, m]) => { if (!cancelled) { setReport(r); setReminders(m); } })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof AdminAuthError) onAuthError(err);
        else toast.error(err.message);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [session, span, onAuthError]);

  if (!isAdminApiConfigured()) return <div className="p-8 text-center text-slate-500">Admin API isn't configured.</div>;
  if (!session) return <AdminLogin onSuccess={() => setSession(getAdminSession())} />;

  const t = report?.total;
  const td = "px-4 py-2 text-right whitespace-nowrap";

  return (
    <AdminShell
      title="Campaign performance"
      subtitle="How each campaign is doing: Google Ads, reminder SMS, bought together, and COD customers paying online by link."
      onSignOut={() => { clearAdminSession(); setSession(null); }}
      actions={
        <div className="flex gap-1" role="group" aria-label="Period">
          {RANGES.map(([label, n]) => (
            <button key={n} onClick={() => setSpan(n)} aria-pressed={span === n}
              className={`px-3 py-1.5 rounded-lg border text-sm ${span === n ? "bg-ayur-green text-white border-ayur-green font-semibold" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
              {label}
            </button>
          ))}
        </div>
      }
    >
      {loading && !report && (
        <p className="text-sm text-slate-400 py-8 text-center"><Loader2 size={15} className="animate-spin inline mr-1.5" /> Loading…</p>
      )}
      {t && (
        <div className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
          {reminders?.ads && <AdsSection ads={reminders.ads} all={reminders.payment.orders} />}
          {reminders && <RemindersSection r={reminders} />}

          <h2 className="text-[15px] font-semibold text-slate-900 pt-3">COD to online by link</h2>
          <p className="text-[12px] text-slate-500 -mt-2">Each cash on delivery customer is sent a link to pay online and skip the COD fee, until the courier is booked.</p>
          {!report.on && (
            <p className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-[12.5px] text-amber-900">
              This campaign is switched off, so no new links are being sent.
            </p>
          )}
          {t.toCheck > 0 && (
            <p className="bg-red-50 border border-red-300 rounded-xl px-4 py-3 text-[12.5px] text-red-900 flex gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              {t.toCheck} customer{t.toCheck > 1 ? "s" : ""} paid online but the order still collects cash. Open the orders marked "Check payment" below.
            </p>
          )}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <Tile label="SMS sent" value={t.texts} note={`to ${t.orders} COD order${t.orders === 1 ? "" : "s"}`} />
            <Tile label="Customers who paid online" value={t.paid} note={t.waiting ? `${t.waiting} can still pay` : "none waiting"} />
            <Tile label="COD orders turned into paid" value={percent(t.paid, t.orders)} note={`${t.notPaid} stayed COD`} />
            <Tile label="Collected online" value={formatMoney(t.paidAmount)} note={`${formatMoney(t.saving)} COD fee given up`} />
          </div>

          <Card title="Day by day" note="By the day the link was first sent" head={["Day", "COD orders", "SMS sent", "Paid online", "Rate", "Waiting", "Stayed COD", "Collected"]}>
            {report.days.map((d) => (
              <tr key={d.day} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-2 whitespace-nowrap">{dayLabel(d.day)}</td>
                <td className={td}>{d.orders}</td><td className={td}>{d.texts}</td>
                <td className={`${td} font-semibold`}>{d.paid}</td><td className={td}>{percent(d.paid, d.orders)}</td>
                <td className={td}>{d.waiting}</td><td className={td}>{d.notPaid}</td><td className={td}>{formatMoney(d.paidAmount)}</td>
              </tr>
            ))}
            {!report.days.length && <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-400">No links were sent in this period.</td></tr>}
          </Card>

          {report.rows.length > 0 && (
            <Card title="Orders" note={t.orders > report.rows.length ? `Latest ${report.rows.length} of ${t.orders}` : undefined} head={["Order", "Customer", "Online price", "SMS", "Sent", "Paid", "Result"]}>
              {report.rows.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-2 font-semibold">#{o.number}</td>
                  <td className={td}>{o.name || "—"}</td><td className={td}>{formatMoney(o.amount)}</td><td className={td}>{o.texts}</td>
                  <td className={td}>{when(o.sentAt)}</td><td className={td}>{o.paidAt ? when(o.paidAt) : "—"}</td>
                  <td className={td}><span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${RESULT[o.result][1]}`}>{RESULT[o.result][0]}</span></td>
                </tr>
              ))}
            </Card>
          )}
          <p className="text-[11px] text-slate-400">SMS sent counts the messages handed to the SMS service. It does not show whether each one reached the phone.</p>
        </div>
      )}
    </AdminShell>
  );
}
