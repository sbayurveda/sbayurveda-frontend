import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { getBoughtTogether, countTogetherAdd } from "../api/checkoutBridge";
import { useCatalogStore } from "../context/catalogStore";
import { useStore } from "../context/store";

const wcId = (id) => Number(String(id).replace(/^wc-/, ""));

// Products customers really bought in the same order as this one, taken from
// past orders on the server. Shows nothing until there is enough to go on.
export default function BoughtTogether({ product }) {
  const products = useCatalogStore((s) => s.products);
  const addToCart = useStore((s) => s.addToCart);
  const [ids, setIds] = useState([]);

  useEffect(() => {
    let cancelled = false;
    getBoughtTogether().then((map) => { if (!cancelled) setIds(map[wcId(product.id)] || []); });
    return () => { cancelled = true; };
  }, [product.id]);

  const others = ids
    .map((id) => products.find((p) => wcId(p.id) === id))
    .filter((p) => p && p.inStock)
    .slice(0, 2);
  if (!product.inStock || others.length === 0) return null;

  const all = [product, ...others];
  const total = all.reduce((sum, p) => sum + p.price, 0);

  function addAll() {
    all.forEach((p) => addToCart(p, 1));
    countTogetherAdd();
    toast.success(`${all.length} items added to cart!`, { icon: "🛒" });
  }

  return (
    <section className="mt-10 bg-white border border-gray-100 rounded-2xl p-5 shadow-card">
      <h2 className="text-lg font-bold text-gray-800 mb-4">Frequently bought together</h2>
      <div className="flex flex-wrap items-center gap-3">
        {all.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3">
            {i > 0 && <Plus size={16} className="text-gray-400 shrink-0" />}
            <Link to={`/product/${p.slug}`} className="w-28 text-center">
              <img src={p.image} alt={p.name} className="w-20 h-20 object-contain mx-auto" loading="lazy" />
              <span className="block text-xs text-gray-700 line-clamp-2 mt-1">{p.name}</span>
              <span className="block text-xs font-semibold text-gray-800">₹{p.price}</span>
            </Link>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <span className="text-sm text-gray-600">Total for all {all.length}: <b className="text-gray-800">₹{total}</b></span>
        <button onClick={addAll} className="btn-primary px-4 py-2 text-sm">Add all {all.length} to cart</button>
      </div>
    </section>
  );
}
