import { Link } from "react-router-dom";
import { ShoppingBag, MapPin, MessageCircle, Phone } from "lucide-react";
import toast from "react-hot-toast";
import { useStore } from "../context/store";
import { useAccount } from "../context/accountStore";
import { useCatalogStore } from "../context/catalogStore";
import { siteInfo } from "../data/siteInfo";
import ClaimOrder from "./ClaimOrder";
import OrdersTable, { whatsappLink } from "./OrdersTable";

// Everything a signed-in customer has: orders first, as that is what they came for.
export default function AccountPanel({ openId }) {
  const { account, leave } = useAccount();
  const products = useCatalogStore((s) => s.products);
  const addToCart = useStore((s) => s.addToCart);

  function reorder(order) {
    const wanted = order.items.map((i) => ({ qty: i.qty, product: products.find((p) => p.id === `wc-${i.productId}` && p.inStock !== false) }));
    const found = wanted.filter((w) => w.product);
    found.forEach((w) => addToCart(w.product, w.qty));
    const missing = wanted.length - found.length;
    if (!found.length) toast.error("Sorry, these products aren't available at the moment.");
    else if (missing) toast(`${missing} product${missing > 1 ? "s are" : " is"} not available at the moment. We added the rest.`);
  }

  const opened = account.orders.find((o) => o.id === openId);
  const orders = opened ? [opened, ...account.orders.filter((o) => o !== opened)] : account.orders;

  return (
    <div>
      <p className="text-sm text-gray-600 mb-4">
        Signed in as <span className="font-semibold text-gray-800 break-all">{account.phoneProved ? account.phone : account.email}</span>.{" "}
        <button onClick={() => leave().catch((err) => toast.error(err.message))} className="font-semibold text-ayur-green">Sign out</button>
      </p>
      <ClaimOrder />
      {account.orders.length > 0 ? (
        <OrdersTable key={opened?.id} orders={orders} onReorder={reorder} cards openId={opened?.id} />
      ) : account.unlinked === 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-10 shadow-card text-center">
          <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 mb-4">
            No orders with this {account.phoneProved ? "number" : "email"} yet. Ordered with another one? Sign out and use that.
          </p>
          <Link to="/category/popular" className="btn-primary px-5 py-2 text-sm">Shop Now</Link>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-6 mt-6">
        {account.addresses.length > 0 && (
          <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2"><MapPin size={17} className="text-ayur-green" /> Saved addresses</h2>
            <p className="text-xs text-gray-500 mt-1 mb-3">From your past orders. You can pick one at checkout.</p>
            <ul className="space-y-3 text-sm text-gray-600">
              {account.addresses.map((a) => (
                <li key={`${a.name}|${a.phone}|${a.flatBuilding}|${a.pincode}`}>
                  <span className="block font-medium text-gray-800">{a.name}, {a.phone}</span>
                  {[a.flatBuilding, a.area, a.city, a.pincode].filter(Boolean).join(", ")}
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card h-fit">
          <h2 className="font-semibold text-gray-800 mb-3">Need help?</h2>
          <div className="flex flex-wrap gap-2">
            <a href={whatsappLink()} target="_blank" rel="noreferrer" className="btn-primary px-4 py-2 text-sm flex items-center gap-2">
              <MessageCircle size={16} /> WhatsApp us
            </a>
            <a href={siteInfo.phoneHref} className="flex items-center gap-2 text-sm font-semibold text-ayur-green bg-ayur-cream px-4 py-2 rounded-lg">
              <Phone size={15} /> Call {siteInfo.phone}
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
