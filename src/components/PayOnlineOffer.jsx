import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { getPayLink } from "../api/checkoutBridge";

// Shown after a COD order is placed. The order is already confirmed, so this
// appears only if there is something to offer and never shows an error.
export default function PayOnlineOffer({ orderId, phone }) {
  const [offer, setOffer] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getPayLink(orderId, phone).then((o) => { if (!cancelled) setOffer(o); });
    return () => { cancelled = true; };
  }, [orderId, phone]);

  if (!offer) return null;
  return (
    <div className="bg-ayur-cream border border-ayur-green/20 rounded-2xl p-5 mb-6 text-center">
      <p className="font-semibold text-gray-800">
        {offer.saving > 0 ? `Pay online now and save ₹${offer.saving}` : "Prefer to pay online?"}
      </p>
      <p className="text-sm text-gray-500 mt-1 mb-4">No need to keep cash ready for the delivery.</p>
      <a href={offer.url} className="btn-primary px-6 py-3 text-sm inline-flex items-center gap-2">
        <Smartphone size={16} /> Pay ₹{offer.amount} by UPI or card
      </a>
      <p className="text-xs text-gray-500 mt-3">
        Your order is confirmed either way. The link works for 24 hours or until we ship.
      </p>
    </div>
  );
}
