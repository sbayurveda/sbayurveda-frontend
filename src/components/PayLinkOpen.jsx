import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { openPayLink } from "../api/checkoutBridge";
import { siteInfo } from "../data/siteInfo";

// Where the link in our "pay online" SMS lands. It goes straight on to the
// payment page, and only stays here when there is nothing left to pay.
export default function PayLinkOpen() {
  const [params] = useSearchParams();
  const p = params.get("p");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!p) return;
    let cancelled = false;
    openPayLink(p)
      .catch((err) => ({ error: err.message }))
      .then((r) => {
        if (cancelled) return;
        // replace, so Back from the payment page doesn't bounce them into it again.
        if (r.state === "open" && /^https:\/\//.test(r.url)) window.location.replace(r.url);
        else setResult(r);
      });
    return () => { cancelled = true; };
  }, [p]);

  if (!p) return null;
  const box = "rounded-2xl border p-4 mb-6 text-sm flex items-start gap-2.5";
  if (!result) {
    return <p className={`${box} bg-white border-gray-100 text-gray-500`}><Loader2 size={18} className="animate-spin shrink-0" /> Opening the payment page…</p>;
  }
  if (result.state === "paid") {
    return (
      <p role="status" className={`${box} bg-green-50 border-green-200 text-green-800`}>
        <CheckCircle2 size={18} className="shrink-0" />
        <span><b>We have already received a payment for order #{result.orderNumber}.</b> Please don't pay again. Any question, call {siteInfo.phone}.</span>
      </p>
    );
  }
  return (
    <p role="status" className={`${box} bg-amber-50 border-amber-200 text-amber-800`}>
      <span>
        {result.state === "closed"
          ? <><b>This payment link is no longer active.</b> Unless order #{result.orderNumber} was cancelled, you can pay cash on delivery. Any question, call {siteInfo.phone}.</>
          : <><b>{result.error || "This link could not be opened."}</b> Please try the link again, or call {siteInfo.phone}.</>}
      </span>
    </p>
  );
}
