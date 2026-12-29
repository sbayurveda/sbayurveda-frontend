import { useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import { fetchReviews } from "../../api/woocommerce";
import Stars from "./Stars";

const shortDate = (d) => {
  const t = Date.parse(d);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
};

// Real reviews only. With none yet, it says so: nothing is made up.
export default function ReviewList({ productId, perPage = 6, showProduct = false, emptyText, columns = "sm:grid-cols-3" }) {
  const [state, setState] = useState({ loading: true, reviews: [] });

  useEffect(() => {
    let live = true;
    fetchReviews({ productId, perPage })
      .then((reviews) => live && setState({ loading: false, reviews }))
      .catch(() => live && setState({ loading: false, reviews: [] }));
    return () => { live = false; };
  }, [productId, perPage]);

  if (state.loading) return <p className="text-sm text-gray-400">Loading reviews…</p>;
  if (!state.reviews.length) return emptyText ? <p className="text-sm text-gray-500">{emptyText}</p> : null;

  return (
    <div className={`grid ${columns} gap-4`}>
      {state.reviews.map((r) => (
        <div key={r.id} className="bg-gray-50 rounded-xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <Stars value={r.rating} size={13} />
            <span className="text-[11px] text-gray-400">{shortDate(r.date)}</span>
          </div>
          {showProduct && r.productName && <p className="text-xs font-semibold text-ayur-green mb-1">{r.productName}</p>}
          <p className="text-sm text-gray-700 mb-2">"{r.text}"</p>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-600">{r.name}</span>
            {r.verified && (
              <span className="flex items-center gap-0.5 text-[11px] text-green-700 font-medium ml-auto">
                <BadgeCheck size={13} /> Verified buyer
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
