import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Star } from "lucide-react";
import { getReviewOrder, saveReview } from "../api/checkoutBridge";
import { useSeo } from "../utils/useSeo";
import Stars from "../components/reviews/Stars";

// Opened from the private link on a delivered order (SMS, email or My
// Account). Each product is rated on its own and saved straight away.
function ProductRow({ o, t, product, onSaved }) {
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (product.rated) {
    return (
      <li className="py-4 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-gray-800">{product.name}</span>
        <span className="flex items-center gap-2 text-xs text-green-700 font-semibold">
          <Stars value={product.rated} size={13} /> Thank you
        </span>
      </li>
    );
  }

  async function submit() {
    setSaving(true);
    setError("");
    try {
      const r = await saveReview({ o, t, productId: product.productId, rating: stars, text });
      onSaved(product.productId, r);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="py-4">
      <p className="text-sm font-medium text-gray-800 mb-2">{product.name}</p>
      <Stars value={stars} size={28} onPick={setStars} label={`Rate ${product.name}`} />
      {stars > 0 && (
        <div className="mt-3 space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="How was it? (optional)"
            className="w-full border border-gray-200 rounded-lg p-3 text-sm"
          />
          <button type="button" onClick={submit} disabled={saving} className="btn-primary px-5 py-2.5 text-sm">
            {saving ? "Saving…" : "Submit rating"}
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </li>
  );
}

export default function RateOrder() {
  useSeo({ title: "Rate your order", path: "/review", noindex: true });
  const [params] = useSearchParams();
  const o = params.get("o") || "";
  const t = params.get("t") || "";
  const [state, setState] = useState({ loading: Boolean(o && t), order: null, error: "" });
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!o || !t) return;
    getReviewOrder(o, t)
      .then((order) => setState({ loading: false, order, error: "" }))
      .catch((err) => setState({ loading: false, order: null, error: err.message }));
  }, [o, t]);

  function onSaved(productId, r) {
    if (r.held) setHeld(true);
    setState((s) => ({
      ...s,
      order: { ...s.order, products: s.order.products.map((p) => (p.productId === productId ? { ...p, rated: r.rated } : p)) },
    }));
  }

  const shell = (children) => <div className="container-px max-w-lg mx-auto py-14">{children}</div>;

  if (!o || !t) {
    return shell(
      <div className="text-center">
        <p className="text-gray-600 mb-6">Please open this page from the link in your message, or from your orders in My Account.</p>
        <Link to="/account" className="btn-primary px-6 py-3 text-sm">My Account</Link>
      </div>,
    );
  }
  if (state.loading) return shell(<p className="text-center text-gray-500">Loading your order…</p>);
  if (state.error) return shell(<p className="text-center text-red-600">{state.error}</p>);

  const { order } = state;
  const allDone = order.products.length > 0 && order.products.every((p) => p.rated);

  return shell(
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8">
      <div className="text-center mb-4">
        {allDone ? <CheckCircle2 size={40} className="mx-auto text-ayur-green mb-3" /> : <Star size={40} className="mx-auto text-amber-400 fill-amber-400 mb-3" />}
        <h1 className="text-2xl font-bold text-gray-800 mb-1">
          {allDone ? "Thank you for your ratings!" : `How was your order${order.name ? `, ${order.name}` : ""}?`}
        </h1>
        <p className="text-sm text-gray-500">Order #{order.orderNumber}</p>
      </div>
      {!order.delivered ? (
        <p className="text-center text-gray-600">You can rate your products once your order has been delivered.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {order.products.map((p) => (
            <ProductRow key={p.productId} o={o} t={t} product={p} onSaved={onSaved} />
          ))}
        </ul>
      )}
      {held && <p className="mt-3 text-xs text-gray-500">Reviews with a link or contact details appear after we check them.</p>}
      <div className="text-center mt-6">
        <Link to="/" className="text-sm font-semibold text-ayur-green">Continue shopping</Link>
      </div>
    </div>,
  );
}
