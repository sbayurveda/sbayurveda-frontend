import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag, MapPin, Phone, Mail, LogOut, Package, ChevronRight, ChevronDown, Smartphone,
  Loader2, ExternalLink, FileText, RotateCcw, ShieldCheck, Truck, HelpCircle, UserCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useStore } from "../context/store";
import { useAccount } from "../context/accountStore";
import { useCatalogStore } from "../context/catalogStore";
import { accountPayLink } from "../api/checkoutBridge";
import { siteInfo } from "../data/siteInfo";
import { statusMeta, InvoiceModal } from "./OrdersTable";
import OrderStages, { hasStages } from "./OrderStages";

const ACTIVE = ["pending", "processing", "on-hold", "shipped"];
const DONE = ["delivered", "completed"];
const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "active", label: "Active", test: (o) => ACTIVE.includes(o.status) },
  { id: "delivered", label: "Delivered", test: (o) => DONE.includes(o.status) },
  { id: "cancelled", label: "Cancelled", test: (o) => !ACTIVE.includes(o.status) && !DONE.includes(o.status) },
];

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const day = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

// The money a COD customer can still pay online, with what it saves. Tapping
// it makes the payment page there and then.
function PayOnlineBox({ order }) {
  const [busy, setBusy] = useState(false);
  const { amount, saving } = order.payOnline;
  async function pay() {
    setBusy(true);
    try {
      const { url } = await accountPayLink(order.id);
      if (!/^https:\/\//.test(url)) throw new Error("We couldn't open the payment page. Please try again.");
      window.location.assign(url);
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  }
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 text-sm">
        <p className="font-semibold text-gray-800">
          {saving > 0 ? <>Pay online and save {money(saving)}</> : "Pay online instead of cash"}
        </p>
        <p className="text-xs text-gray-600 mt-0.5">
          Cash on delivery: {money(order.total)}. Pay {money(amount)} now by UPI or card. No cash needed at the door.
        </p>
      </div>
      <button onClick={pay} disabled={busy} className="btn-primary px-4 py-2.5 text-sm inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-70">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />} Pay {money(amount)} now
      </button>
    </div>
  );
}

function OrderCard({ order, products, open, onToggle, onInvoice, onReorder }) {
  const meta = statusMeta(order.status);
  const pics = order.items
    .map((i) => products.find((p) => p.id === `wc-${i.productId}`))
    .filter((p) => p?.image)
    .slice(0, 3);
  const first = order.items[0]?.name || "Order";
  const more = order.items.length - 1;
  const cod = order.payment === "cod";

  return (
    <li className="bg-white border border-gray-100 rounded-2xl shadow-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gray-50/70 border-b border-gray-100">
        <div className="text-xs text-gray-500">
          <span className="font-semibold text-gray-800 text-sm">Order #{order.id}</span>
          <span className="mx-1.5">·</span>
          {day(order.date)}
        </div>
        <span className={`badge ${meta.className}`}>{meta.label}</span>
      </div>

      <div className="p-4 space-y-4">
        <button onClick={onToggle} className="w-full flex items-center gap-3 text-left">
          <div className="flex -space-x-3 shrink-0">
            {pics.length ? pics.map((p) => (
              <img key={p.id} src={p.image} alt="" loading="lazy" className="w-14 h-14 rounded-xl border-2 border-white bg-white object-contain shadow-sm" />
            )) : (
              <span className="w-14 h-14 rounded-xl bg-ayur-cream flex items-center justify-center"><Package size={22} className="text-ayur-green" /></span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 line-clamp-2">{first}{more > 0 && <span className="text-gray-500"> + {more} more</span>}</p>
            <p className="text-sm mt-1">
              <span className="font-bold text-gray-800">{money(order.total)}</span>
              <span className="text-xs text-gray-500"> · {cod ? "Cash on delivery" : "Paid online"}</span>
            </p>
          </div>
          {open ? <ChevronDown size={18} className="text-gray-400 shrink-0" /> : <ChevronRight size={18} className="text-gray-400 shrink-0" />}
        </button>

        {hasStages(order.status) && <OrderStages status={order.status} />}

        {order.payOnline && <PayOnlineBox order={order} />}

        {open && (
          <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-3">
            <ul className="space-y-1.5 text-gray-600">
              {order.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{item.name} <span className="text-gray-400">x{item.qty}</span></span>
                  <span className="shrink-0">{money(item.total)}</span>
                </li>
              ))}
              {Number(order.shippingTotal) > 0 && <li className="flex justify-between text-gray-500"><span>Delivery</span><span>{money(order.shippingTotal)}</span></li>}
              {Number(order.feeTotal) > 0 && <li className="flex justify-between text-gray-500"><span>COD fee</span><span>{money(order.feeTotal)}</span></li>}
              <li className="flex justify-between font-semibold text-gray-800 border-t border-gray-200 pt-1.5"><span>Total</span><span>{money(order.total)}</span></li>
            </ul>
            <p className="text-xs text-gray-500">Payment: {order.paymentLabel || (cod ? "Cash on delivery" : "Online")}</p>
            {order.billingAddress?.line && (
              <p className="text-xs text-gray-500">Address: {[order.billingAddress.name, order.billingAddress.line].filter(Boolean).join(", ")}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 border-t border-gray-100 text-xs font-semibold">
        {order.trackingUrl ? (
          <a href={order.trackingUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-1.5 py-3 text-blue-700 hover:bg-blue-50">
            <Truck size={14} /> Track <ExternalLink size={11} />
          </a>
        ) : (
          <button onClick={onToggle} className="flex items-center justify-center gap-1.5 py-3 text-gray-600 hover:bg-gray-50">
            <Package size={14} /> {open ? "Hide" : "Details"}
          </button>
        )}
        <button onClick={onInvoice} className="flex items-center justify-center gap-1.5 py-3 text-gray-600 border-x border-gray-100 hover:bg-gray-50">
          <FileText size={14} /> Invoice
        </button>
        <button onClick={onReorder} className="flex items-center justify-center gap-1.5 py-3 text-ayur-green hover:bg-ayur-cream">
          <RotateCcw size={14} /> Buy again
        </button>
      </div>
    </li>
  );
}

function OrdersSection({ orders, products, openId, onReorder }) {
  const [filter, setFilter] = useState("all");
  const [openIds, setOpenIds] = useState(() => new Set(openId ? [openId] : []));
  const [invoice, setInvoice] = useState(null);
  const shown = orders.filter(FILTERS.find((f) => f.id === filter).test);
  const toggle = (id) => setOpenIds((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  if (!orders.length) {
    return (
      <div className="bg-white border border-gray-100 rounded-2xl p-10 shadow-card text-center">
        <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
        <p className="text-gray-500 mb-4">No orders with this sign-in yet. Ordered with another number? Sign out and use that one.</p>
        <Link to="/category/popular" className="btn-primary px-5 py-2 text-sm">Shop Now</Link>
      </div>
    );
  }
  return (
    <div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 mb-4 -mx-1 px-1">
        {FILTERS.map((f) => {
          const n = orders.filter(f.test).length;
          if (f.id !== "all" && !n) return null;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border ${filter === f.id ? "bg-ayur-green text-white border-ayur-green" : "bg-white text-gray-600 border-gray-200 hover:border-ayur-green"}`}
            >
              {f.label} ({n})
            </button>
          );
        })}
      </div>
      <ul className="space-y-4">
        {shown.map((o) => (
          <OrderCard
            key={o.id}
            order={o}
            products={products}
            open={openIds.has(o.id)}
            onToggle={() => toggle(o.id)}
            onInvoice={() => setInvoice(o)}
            onReorder={() => onReorder(o)}
          />
        ))}
      </ul>
      {invoice && <InvoiceModal order={invoice} onClose={() => setInvoice(null)} />}
    </div>
  );
}

function AddressesSection({ addresses }) {
  if (!addresses.length) {
    return <p className="bg-white border border-gray-100 rounded-2xl p-8 shadow-card text-center text-sm text-gray-500">Addresses from your orders will show here.</p>;
  }
  return (
    <div>
      <p className="text-sm text-gray-500 mb-3">From your past orders. You can pick one at checkout.</p>
      <ul className="grid sm:grid-cols-2 gap-4">
        {addresses.map((a) => (
          <li key={`${a.name}|${a.phone}|${a.flatBuilding}|${a.pincode}`} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-card text-sm text-gray-600">
            <p className="font-semibold text-gray-800 flex items-center gap-2"><MapPin size={15} className="text-ayur-green" /> {a.name}</p>
            <p className="mt-1.5">{[a.flatBuilding, a.area, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</p>
            <p className="mt-1.5 text-gray-500">Mobile: {a.phone}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HelpSection() {
  const row = "flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50";
  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <a href={siteInfo.phoneHref} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-card flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-ayur-cream flex items-center justify-center"><Phone size={18} className="text-ayur-green" /></span>
          <span className="text-sm"><span className="block font-semibold text-gray-800">Call us</span><span className="text-gray-500">{siteInfo.phone}</span></span>
        </a>
        <a href={`mailto:${siteInfo.email}`} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-card flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-ayur-cream flex items-center justify-center"><Mail size={18} className="text-ayur-green" /></span>
          <span className="text-sm min-w-0"><span className="block font-semibold text-gray-800">Email us</span><span className="text-gray-500 break-all">{siteInfo.email}</span></span>
        </a>
      </div>
      <nav className="bg-white border border-gray-100 rounded-2xl shadow-card divide-y divide-gray-100 text-sm text-gray-700 overflow-hidden">
        {[
          ["/policy/refund", "Returns and refunds", RotateCcw],
          ["/policy/2x-guarantee", "2X refund guarantee", ShieldCheck],
          ["/policy/shipping", "Shipping and delivery", Truck],
          ["/policy/payment", "Payments", Smartphone],
        ].map(([to, label, Icon]) => (
          <Link key={to} to={to} className={row}>
            <Icon size={16} className="text-ayur-green" /> <span className="flex-1">{label}</span> <ChevronRight size={16} className="text-gray-400" />
          </Link>
        ))}
      </nav>
    </div>
  );
}

// A signed-in customer's account, laid out like a pharmacy app: who they are,
// a menu, and orders first as that is what most come for.
export default function AccountPanel({ openId }) {
  const { account, leave } = useAccount();
  const products = useCatalogStore((s) => s.products);
  const addToCart = useStore((s) => s.addToCart);
  const [tab, setTab] = useState("orders");

  function reorder(order) {
    const wanted = order.items.map((i) => ({ qty: i.qty, product: products.find((p) => p.id === `wc-${i.productId}` && p.inStock !== false) }));
    const found = wanted.filter((w) => w.product);
    found.forEach((w) => addToCart(w.product, w.qty));
    const missing = wanted.length - found.length;
    if (!found.length) toast.error("Sorry, these products aren't available at the moment.");
    else if (missing) toast(`${missing} product${missing > 1 ? "s are" : " is"} not available at the moment. We added the rest.`);
  }
  const signOut = () => leave().catch((err) => toast.error(err.message));

  const opened = account.orders.find((o) => o.id === openId);
  const orders = opened ? [opened, ...account.orders.filter((o) => o !== opened)] : account.orders;
  const toPay = account.orders.filter((o) => o.payOnline);
  const active = account.orders.filter((o) => ACTIVE.includes(o.status)).length;
  const who = account.phoneProved ? `+91 ${account.phone}` : account.email;

  const menu = [
    { id: "orders", label: "My Orders", short: "Orders", icon: Package, count: account.orders.length },
    { id: "addresses", label: "Saved Addresses", short: "Addresses", icon: MapPin, count: account.addresses.length },
    { id: "help", label: "Help & Support", short: "Help", icon: HelpCircle },
  ];

  return (
    <div>
      <div className="rounded-2xl bg-gradient-to-r from-ayur-green to-ayur-green-dark text-white p-5 sm:p-6 mb-5 flex items-center gap-4">
        <span className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center shrink-0"><UserCircle size={34} /></span>
        <div className="flex-1 min-w-0">
          <p className="text-sm text-white/80">My Account</p>
          <p className="text-lg font-bold break-all">{who}</p>
          <p className="text-xs text-white/80 mt-0.5">{account.orders.length} order{account.orders.length === 1 ? "" : "s"}{active > 0 && ` · ${active} on the way`}</p>
        </div>
        <button onClick={signOut} className="hidden sm:flex items-center gap-1.5 text-sm font-semibold bg-white/15 hover:bg-white/25 px-3 py-2 rounded-lg">
          <LogOut size={15} /> Sign out
        </button>
      </div>


      <div className="grid lg:grid-cols-[240px_1fr] gap-5 items-start">
        {/* Four tiles on a phone, a side menu on a computer. */}
        <nav className="bg-white border border-gray-100 rounded-2xl shadow-card p-1.5 lg:p-2 grid grid-cols-4 lg:flex lg:flex-col gap-1 lg:sticky lg:top-24">
          {menu.map(({ id, label, short, icon: Icon, count }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={`flex flex-col lg:flex-row items-center gap-1 lg:gap-2.5 px-1 lg:px-3 py-2 lg:py-2.5 rounded-xl text-[11px] lg:text-sm font-medium ${tab === id ? "bg-ayur-cream text-ayur-green-dark" : "text-gray-600 hover:bg-gray-50"}`}
            >
              <Icon size={18} className={tab === id ? "text-ayur-green" : "text-gray-400"} />
              <span className="lg:hidden">{short}</span>
              <span className="hidden lg:block flex-1 text-left">{label}</span>
              {count > 0 && <span className="hidden lg:inline text-xs text-gray-500 bg-gray-100 rounded-full px-2 py-0.5">{count}</span>}
            </button>
          ))}
          <button onClick={signOut} className="flex flex-col lg:flex-row items-center gap-1 lg:gap-2.5 px-1 lg:px-3 py-2 lg:py-2.5 rounded-xl text-[11px] lg:text-sm font-medium text-red-600 hover:bg-red-50 lg:mt-2 lg:border-t lg:border-gray-100 lg:rounded-t-none">
            <LogOut size={18} /> <span>Sign out</span>
          </button>
        </nav>

        <section>
          {toPay.length > 0 && tab !== "orders" && (
            <button onClick={() => setTab("orders")} className="w-full text-left rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 mb-4 text-sm text-gray-800 flex items-center gap-2">
              <Smartphone size={16} className="text-amber-700 shrink-0" />
              <span className="flex-1">{toPay.length === 1 ? `Order #${toPay[0].id} can be paid online` : `${toPay.length} orders can be paid online`}. See My Orders.</span>
              <ChevronRight size={16} className="text-gray-400" />
            </button>
          )}
          {tab === "orders" && <OrdersSection orders={orders} products={products} openId={opened?.id} onReorder={reorder} />}
          {tab === "addresses" && <AddressesSection addresses={account.addresses} />}
          {tab === "help" && <HelpSection />}
        </section>
      </div>
    </div>
  );
}
