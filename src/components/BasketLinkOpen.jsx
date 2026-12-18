import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useStore } from "../context/store";

// "12x1.345x2" from a reminder SMS: product ids and quantities, nothing else.
export function parseBasket(value) {
  const items = [];
  for (const part of String(value || "").split(".").slice(0, 8)) {
    const m = /^(\d{1,9})x(\d{1,2})$/.exec(part);
    if (m && Number(m[1]) > 0 && Number(m[2]) > 0) items.push({ id: `wc-${Number(m[1])}`, qty: Math.min(Number(m[2]), 20) });
  }
  return items;
}

// Where the link in a reminder SMS lands: the items go into the basket,
// alongside anything already there, and the customer goes on to checkout.
export default function BasketLinkOpen() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const value = params.get("cart");

  useEffect(() => {
    if (!value) return;
    const items = parseBasket(value);
    if (items.length === 0) return;
    const cart = useStore.getState().cart;
    const merged = [...cart];
    for (const i of items) if (!merged.some((c) => c.id === i.id)) merged.push(i);
    useStore.setState({ cart: merged });
    navigate("/checkout", { replace: true });
  }, [value, navigate]);

  if (!value || parseBasket(value).length === 0) return null;
  return (
    <p className="rounded-2xl border p-4 mb-6 text-sm flex items-start gap-2.5 bg-white border-gray-100 text-gray-500">
      <Loader2 size={18} className="animate-spin shrink-0" /> Putting your items in the basket…
    </p>
  );
}
