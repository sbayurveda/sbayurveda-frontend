import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { confirmPayLink } from "../api/checkoutBridge";
import { siteInfo } from "../data/siteInfo";

// What a customer sees when Razorpay brings them back after paying for a COD
// order. The address only says which link to look at; the server asks Razorpay.
export default function PayLinkResult() {
  const [params] = useSearchParams();
  const id = params.get("razorpay_payment_link_id");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    confirmPayLink(id)
      .catch(() => ({ unknown: true }))
      .then((r) => { if (!cancelled) setResult(r); });
    return () => { cancelled = true; };
  }, [id]);

  if (!id) return null;
  const box = "rounded-2xl border p-4 mb-6 text-sm flex items-start gap-2.5";
  if (!result) {
    return <p className={`${box} bg-white border-gray-100 text-gray-500`}><Loader2 size={18} className="animate-spin shrink-0" /> Checking your payment…</p>;
  }
  if (result.paid && !result.needsCheck) {
    return (
      <p role="status" className={`${box} bg-green-50 border-green-200 text-green-800`}>
        <CheckCircle2 size={18} className="shrink-0" />
        <span><b>Payment received.</b> Order #{result.orderNumber} is paid in full, ₹{result.total}. There is nothing to pay on delivery.</span>
      </p>
    );
  }
  return (
    <p role="status" className={`${box} bg-amber-50 border-amber-200 text-amber-800`}>
      <span>
        {result.needsCheck
          ? <><b>Payment received, and our team is checking it.</b> Your parcel may already be on its way as cash on delivery. Please contact us before paying the courier: {siteInfo.phone}.</>
          : <><b>We could not confirm the payment yet.</b> If money has left your account, please don't pay again. Contact us on {siteInfo.phone} and we will check it.</>}
      </span>
    </p>
  );
}
