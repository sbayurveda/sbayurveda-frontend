import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAccount } from "../context/accountStore";
import { claimOrder } from "../api/checkoutBridge";

// Shown when an order carries this number or email but nothing proves it is
// this person's. Says no more than that until they give its order number.
export default function ClaimOrder() {
  const { account, setAccount, load } = useAccount();
  const [number, setNumber] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!account.unlinked) return null;
  const many = account.unlinked > 1;

  async function submit(e) {
    e.preventDefault();
    if (!number || busy) return;
    setBusy(true);
    setError("");
    try {
      setAccount(await claimOrder(number));
      setNumber("");
    } catch (err) {
      setError(err.message);
      if (err.status === 401) load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-ayur-cream border border-ayur-green/20 rounded-2xl p-5 mb-6">
      <p className="font-semibold text-gray-800">{many ? `We found ${account.unlinked} ${account.orders.length ? "more " : ""}orders` : `We found ${account.orders.length ? "another" : "an"} order`}</p>
      <p className="text-sm text-gray-500 mt-1 mb-3">
        Enter {many ? "an" : "the"} order number to add it. It's in your order SMS or email. We ask once, to keep your details private.
      </p>
      <div className="flex gap-2 max-w-sm">
        <input
          value={number}
          onChange={(e) => { setNumber(e.target.value.replace(/\D/g, "").slice(0, 10)); setError(""); }}
          inputMode="numeric"
          aria-label="Order number"
          placeholder="e.g. 16170"
          className="flex-1 min-w-0 border border-gray-200 rounded-lg px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
        />
        <button disabled={!number || busy} className="btn-primary px-5 text-sm flex items-center gap-2 disabled:opacity-60">
          {busy && <Loader2 size={14} className="animate-spin" />} Add
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600 mt-2">{error}</p>}
    </form>
  );
}
