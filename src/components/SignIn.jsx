import { useEffect, useState } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { useStore } from "../context/store";
import { useAccount } from "../context/accountStore";
import { sendLoginCode, verifyLoginCode } from "../api/checkoutBridge";

const inputCls =
  "w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30";

// One box for a mobile number or an email, then the code. There is nothing to
// register: the account is whatever orders belong to what they prove is theirs.
export default function SignIn() {
  const { account, setAccount } = useAccount();
  const deviceOrders = useStore((s) => s.orders);
  const [to, setTo] = useState("");
  const [sent, setSent] = useState(null); // { id, via, to }
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(kind, fn) {
    if (busy) return;
    setBusy(kind);
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const send = () => run("send", async () => {
    const next = await sendLoginCode(sent?.to || to);
    setSent(next);
    setWait(next.resendIn);
    setCode("");
  });
  const verify = () => run("verify", async () => {
    // Orders placed in this browser, so their numbers need not be typed.
    setAccount(await verifyLoginCode({ id: sent.id, code, orders: deviceOrders.slice(0, 5).map((o) => o.id) }));
  });
  const startAgain = () => {
    setSent(null);
    setTo("");
    setCode("");
    setError("");
    setWait(0);
  };

  const what = account.emailOn ? "Mobile number or email" : "Mobile number";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!sent) send();
        else if (code.length === 6) verify();
      }}
      className="bg-white border border-gray-100 rounded-2xl p-6 shadow-card mb-6 max-w-md"
    >
      <h2 className="font-semibold text-gray-800 flex items-center gap-2 mb-1">
        <Smartphone size={18} className="text-ayur-green" /> {sent ? "Enter your code" : "Sign in to see your orders"}
      </h2>
      {!sent ? (
        <>
          <p className="text-sm text-gray-500 mb-4">We'll send you a 6-digit code. No password needed.</p>
          <label htmlFor="signin-to" className="block text-xs font-semibold text-gray-600 mb-1">{what}</label>
          <input
            id="signin-to"
            value={to}
            onChange={(e) => { setTo(e.target.value); setError(""); }}
            inputMode={account.emailOn ? "email" : "tel"}
            autoComplete="username"
            autoCapitalize="none"
            className={inputCls}
          />
        </>
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">
            We sent it {sent.via === "email" ? "by email" : "by SMS"} to{" "}
            <span className="font-semibold text-gray-700 break-all">{sent.to}</span>.{" "}
            <button type="button" onClick={startAgain} disabled={Boolean(busy)} className="text-ayur-green font-semibold">Change</button>
          </p>
          <input
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }}
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="6-digit code"
            placeholder="••••••"
            className="w-full border border-gray-200 rounded-lg px-3 py-3 text-center text-xl tracking-[0.4em] font-semibold focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
          />
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}

      <button
        disabled={Boolean(busy) || (sent ? code.length !== 6 : !to.trim())}
        className="btn-primary w-full py-3 text-sm mt-4 flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {busy && <Loader2 size={15} className="animate-spin" />}
        {sent ? "Sign in" : "Send code"}
      </button>

      {sent && (
        <div className="text-center text-sm mt-4 space-y-2">
          {wait > 0 ? (
            <p className="text-gray-400">Didn't get it? You can ask again in {wait}s</p>
          ) : (
            <button type="button" onClick={send} disabled={Boolean(busy)} className="text-ayur-green font-semibold">Send a new code</button>
          )}
          {account.emailOn && (
            <p>
              <button type="button" onClick={startAgain} disabled={Boolean(busy)} className="text-gray-500 underline">
                {sent.via === "email" ? "Use my mobile number instead" : "Use my email instead"}
              </button>
            </p>
          )}
        </div>
      )}
    </form>
  );
}
