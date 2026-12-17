import { useEffect, useState } from "react";
import { Loader2, Smartphone, X } from "lucide-react";

/**
 * Asks for the code texted to a cash-on-delivery customer.
 *
 * `otp` is `{ id, resendIn, canSkip }` from the server. A text can fail to
 * arrive without anyone being told, so after a second one the customer may
 * place the order without it; the shop then sees it as not verified.
 */
export default function CodOtpDialog({ phone, otp, offerSignIn, onSubmit, onResend, onClose }) {
  const [code, setCode] = useState("");
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [wait, setWait] = useState(otp.resendIn);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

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

  const submit = (e) => {
    e.preventDefault();
    if (code.length === 6) run("code", () => onSubmit({ code, ...(offerSignIn ? { keep } : {}) }));
  };
  const resend = () => run("resend", async () => {
    const next = await onResend();
    if (next) setWait(next.resendIn);
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4">
      <form
        onSubmit={submit}
        role="dialog" aria-modal="true" aria-labelledby="cod-otp-title"
        className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between mb-1">
          <h2 id="cod-otp-title" className="font-semibold text-gray-800 flex items-center gap-2">
            <Smartphone size={18} className="text-ayur-green" /> Confirm your order
          </h2>
          <button type="button" onClick={onClose} disabled={Boolean(busy)} aria-label="Close" className="p-1 -m-1 text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Enter the 6-digit code we sent by SMS to <span className="font-semibold text-gray-700">{phone}</span>.{" "}
          <button type="button" onClick={onClose} disabled={Boolean(busy)} className="text-ayur-green font-semibold">
            Wrong number? Change it
          </button>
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
        {offerSignIn && (
          <label className="flex items-center gap-2 text-sm text-gray-600 mt-3 cursor-pointer">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="w-4 h-4 accent-ayur-green" />
            Keep me signed in on this phone
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}

        <button
          type="submit"
          disabled={code.length !== 6 || Boolean(busy)}
          className="btn-primary w-full py-3 text-sm mt-4 flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {busy === "code" && <Loader2 size={15} className="animate-spin" />}
          {busy === "code" ? "Placing Order..." : "Confirm order"}
        </button>

        <div className="text-center text-sm mt-4 space-y-2">
          {wait > 0 ? (
            <p className="text-gray-400">Didn't get it? You can ask again in {wait}s</p>
          ) : (
            <>
              <button type="button" onClick={resend} disabled={Boolean(busy)} className="text-ayur-green font-semibold disabled:opacity-60">
                {busy === "resend" ? "Sending..." : "Send a new code"}
              </button>
              {otp.canSkip && (
                <p>
                  <button
                    type="button"
                    onClick={() => run("skip", () => onSubmit({ skip: true }))}
                    disabled={Boolean(busy)}
                    className="text-gray-500 underline disabled:opacity-60"
                  >
                    {busy === "skip" ? "Placing Order..." : "Code not arriving? Place order without it"}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      </form>
    </div>
  );
}
