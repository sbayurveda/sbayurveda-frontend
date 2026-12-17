import { useEffect, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import toast from "react-hot-toast";
import { AdminAuthError, fetchSmsStatus, fetchServerIp, sendTestSms } from "../../api/adminApi";

const State = ({ label, on }) => (
  <p className="flex items-center justify-between text-[12.5px] text-slate-600">
    {label}
    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
      on ? "bg-green-50 text-green-700 border-green-200" : "bg-slate-50 text-slate-500 border-slate-200"}`}>
      {on ? "On" : "Off"}
    </span>
  </p>
);

export default function SmsCard({ onAuthError }) {
  const [status, setStatus] = useState(null);
  const [ips, setIps] = useState(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    fetchSmsStatus().then(setStatus).catch((err) => {
      if (err instanceof AdminAuthError) onAuthError(err);
    });
  }, [onAuthError]);

  async function run(kind, fn) {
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

  if (!status) return null;
  const btn = "border border-slate-300 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5 disabled:opacity-50";

  return (
    <div className="bg-white border border-slate-200 rounded-xl lg:col-span-2">
      <header className="px-4 py-3 border-b border-slate-100">
        <h2 className="text-[13.5px] font-semibold flex items-center gap-1.5">
          <MessageSquare size={14} className="text-ayur-green" /> SMS
        </h2>
        <p className="text-[11px] text-slate-500 mt-0.5">Switched on and off in Hostinger, not here.</p>
      </header>
      <div className="px-4 py-3 space-y-2.5">
        <State label="MSG91 key added" on={status.configured} />
        <State label="OTP on cash-on-delivery orders" on={status.codOtp} />
        <State label="Order messages (confirmed, shipped, delivered, delayed)" on={status.orderUpdates} />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" className={btn} disabled={Boolean(busy)} onClick={() => run("ip", async () => setIps(await fetchServerIp()))}>
            {busy === "ip" && <Loader2 size={13} className="animate-spin" />} Show server IP address
          </button>
          {ips && (
            <span className="text-[12.5px] font-mono text-slate-800 break-all">
              {[ips.v4, ips.v6].filter(Boolean).join("  ·  ")}
            </span>
          )}
        </div>

        {status.configured && (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run("test", async () => {
                await sendTestSms(phone);
                toast.success("MSG91 accepted it. Check the phone.");
              });
            }}
          >
            <input
              value={phone} onChange={(e) => setPhone(e.target.value)}
              inputMode="numeric" placeholder="10-digit mobile" aria-label="Mobile number for the test SMS"
              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm w-40 focus:outline-none focus:ring-2 focus:ring-ayur-green/25"
            />
            <button className={btn} disabled={Boolean(busy) || phone.replace(/\D/g, "").length < 10}>
              {busy === "test" && <Loader2 size={13} className="animate-spin" />} Send a test SMS
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
