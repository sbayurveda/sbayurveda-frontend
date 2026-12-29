import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag, MapPin, Phone, Mail, LogOut, Package, ChevronRight, ChevronDown, Smartphone,
  Loader2, ExternalLink, Pencil, FileText, RotateCcw, ShieldCheck, Truck, HelpCircle, UserCircle, Star,
} from "lucide-react";
import toast from "react-hot-toast";
import { useStore } from "../context/store";
import { useAccount } from "../context/accountStore";
import { useCatalogStore } from "../context/catalogStore";
import { accountPayLink, saveAccountName, saveAccountAddress, deleteAccountAddress } from "../api/checkoutBridge";
import { INDIAN_STATES } from "../data/indianStates";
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
  // Each item with its product, when the shop still sells it, so it can be opened.
  const lines = order.items.map((i) => ({ ...i, product: products.find((p) => p.id === `wc-${i.productId}`) }));
  const shown = open ? lines : lines.slice(0, 2);
  const hidden = lines.length - shown.length;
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
        <ul className="space-y-3">
          {shown.map((item, i) => {
            const pic = item.product?.image
              ? <img src={item.product.image} alt="" loading="lazy" className="w-14 h-14 rounded-xl border border-gray-100 bg-white object-contain shrink-0" />
              : <span className="w-14 h-14 rounded-xl bg-ayur-cream flex items-center justify-center shrink-0"><Package size={22} className="text-ayur-green" /></span>;
            const body = (
              <>
                {pic}
                <span className="flex-1 min-w-0">
                  <span className={`block text-sm font-medium line-clamp-2 ${item.product?.slug ? "text-gray-800 group-hover:text-ayur-green" : "text-gray-800"}`}>{item.name}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">Qty {item.qty} · {money(item.total)}</span>
                </span>
                {item.product?.slug && <ChevronRight size={16} className="text-gray-300 group-hover:text-ayur-green shrink-0" />}
              </>
            );
            return (
              <li key={i}>
                {item.product?.slug
                  ? <Link to={`/product/${item.product.slug}`} className="group flex items-center gap-3">{body}</Link>
                  : <div className="flex items-center gap-3">{body}</div>}
              </li>
            );
          })}
        </ul>
        <div className="flex items-center justify-between gap-3 text-sm">
          <p>
            <span className="font-bold text-gray-800">{money(order.total)}</span>
            <span className="text-xs text-gray-500"> · {cod ? "Cash on delivery" : "Paid online"}</span>
          </p>
          <button onClick={onToggle} className="text-xs font-semibold text-ayur-green flex items-center gap-1">
            {open ? "Less" : hidden > 0 ? `+ ${hidden} more item${hidden > 1 ? "s" : ""}` : "Bill details"}
            {open ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />}
          </button>
        </div>

        {hasStages(order.status) && <OrderStages status={order.status} />}

        {order.payOnline && <PayOnlineBox order={order} />}

        {order.reviewUrl && (
          <a
            href={order.reviewUrl.replace(/^https?:\/\/[^/]+/, "")}
            className="flex items-center justify-center gap-1.5 border border-amber-300 bg-amber-50 text-amber-800 rounded-lg py-2 text-sm font-semibold hover:bg-amber-100"
          >
            <Star size={15} className="fill-amber-400 text-amber-400" /> Rate your products
          </a>
        )}

        {open && (
          <div className="bg-gray-50 rounded-xl p-4 text-sm space-y-3">
            <ul className="space-y-1.5 text-gray-600">
              <li className="flex justify-between"><span>Items</span><span>{money(order.items.reduce((n, i) => n + Number(i.total || 0), 0))}</span></li>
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

const BLANK = { name: "", phone: "", flatBuilding: "", area: "", landmark: "", city: "", state: "", pincode: "", isDefault: false };

function AddressForm({ start, onDone }) {
  const setAccount = useAccount((st) => st.setAccount);
  const [f, setF] = useState({ ...BLANK, ...start });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const input = "w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30";

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      setAccount(await saveAccountAddress(f));
      toast.success(f.id ? "Address updated" : "Address saved");
      onDone();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-5 shadow-card space-y-3 mb-4">
      <p className="font-semibold text-gray-800">{f.id ? "Edit address" : "Add a new address"}</p>
      <div className="grid sm:grid-cols-2 gap-3">
        <input className={input} placeholder="Receiver's name *" value={f.name} onChange={set("name")} autoComplete="name" />
        <input className={input} placeholder="Receiver's mobile number *" value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: e.target.value.replace(/\D/g, "").slice(-10) }))} inputMode="numeric" autoComplete="tel-national" />
      </div>
      <input className={input} placeholder="House / flat no., building *" value={f.flatBuilding} onChange={set("flatBuilding")} autoComplete="address-line1" />
      <input className={input} placeholder="Area, street, sector" value={f.area} onChange={set("area")} autoComplete="address-line2" />
      <input className={input} placeholder="Landmark (optional)" value={f.landmark} onChange={set("landmark")} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <input className={input} placeholder="Pincode *" value={f.pincode} onChange={(e) => setF((x) => ({ ...x, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))} inputMode="numeric" autoComplete="postal-code" />
        <input className={input} placeholder="City *" value={f.city} onChange={set("city")} autoComplete="address-level2" />
        <select className={`${input} bg-white col-span-2 sm:col-span-1`} value={f.state} onChange={set("state")}>
          <option value="">State *</option>
          {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm text-gray-600">
        <input type="checkbox" checked={f.isDefault} onChange={set("isDefault")} className="accent-ayur-green" /> Use this address first at checkout
      </label>
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={busy} className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2 disabled:opacity-70">
          {busy && <Loader2 size={15} className="animate-spin" />} Save address
        </button>
        <button type="button" onClick={onDone} className="px-4 py-2.5 text-sm font-semibold text-gray-600 rounded-lg hover:bg-gray-50">Cancel</button>
      </div>
    </form>
  );
}

function AddressesSection({ addresses }) {
  const setAccount = useAccount((st) => st.setAccount);
  const [editing, setEditing] = useState(null); // null, or the address being added or changed
  const saved = addresses.filter((a) => a.saved);
  const past = addresses.filter((a) => !a.saved);

  async function remove(a) {
    if (!window.confirm("Remove this address?")) return;
    try {
      setAccount(await deleteAccountAddress(a.id));
      toast.success("Address removed");
    } catch (err) {
      toast.error(err.message);
    }
  }
  const makeDefault = async (a) => {
    try { setAccount(await saveAccountAddress({ ...a, isDefault: true })); } catch (err) { toast.error(err.message); }
  };
  const card = (a, actions) => (
    <li key={a.id || `${a.name}|${a.phone}|${a.flatBuilding}|${a.pincode}`} className="bg-white border border-gray-100 rounded-2xl p-4 shadow-card text-sm text-gray-600 flex flex-col">
      <p className="font-semibold text-gray-800 flex items-center gap-2">
        <MapPin size={15} className="text-ayur-green shrink-0" /> {a.name}
        {a.isDefault && <span className="badge bg-ayur-cream text-ayur-green-dark ml-auto">Default</span>}
      </p>
      <p className="mt-1.5">{[a.flatBuilding, a.area, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</p>
      <p className="mt-1.5 text-gray-500">Mobile: {a.phone}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 pt-3 border-t border-gray-100 text-xs font-semibold">{actions}</div>
    </li>
  );

  return (
    <div>
      {editing ? (
        <AddressForm key={editing.id || "new"} start={editing} onDone={() => setEditing(null)} />
      ) : (
        <button onClick={() => setEditing({ ...BLANK, isDefault: saved.length === 0 })} className="w-full mb-4 rounded-2xl border-2 border-dashed border-ayur-green/40 bg-white py-4 text-sm font-semibold text-ayur-green hover:bg-ayur-cream">
          + Add new address
        </button>
      )}
      {saved.length > 0 && (
        <ul className="grid sm:grid-cols-2 gap-4 mb-6">
          {saved.map((a) => card(a, <>
            <button onClick={() => setEditing(a)} className="text-ayur-green">Edit</button>
            <button onClick={() => remove(a)} className="text-red-600">Remove</button>
            {!a.isDefault && <button onClick={() => makeDefault(a)} className="text-gray-600">Make default</button>}
          </>))}
        </ul>
      )}
      {past.length > 0 && (
        <>
          <p className="text-sm text-gray-500 mb-3">Used in your past orders</p>
          <ul className="grid sm:grid-cols-2 gap-4">
            {past.map((a) => card(a, <button onClick={() => setEditing({ ...BLANK, ...a, isDefault: saved.length === 0 })} className="text-ayur-green">Save to my addresses</button>))}
          </ul>
        </>
      )}
      {!addresses.length && !editing && <p className="text-center text-sm text-gray-500 py-6">No addresses yet. Add one to check out faster.</p>}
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

// Their name, large, with a pencil to change it.
function NameLine({ name }) {
  const setAccount = useAccount((st) => st.setAccount);
  const [value, setValue] = useState(null); // null while not editing
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      setAccount(await saveAccountName(value));
      setValue(null);
    } catch (err) {
      toast.error(err.message);
    }
    setBusy(false);
  }
  if (value !== null) {
    return (
      <form onSubmit={save} className="flex items-center gap-2 my-0.5">
        <input autoFocus onFocus={(e) => e.target.select()} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Your name" autoComplete="name"
          className="min-w-0 flex-1 rounded-lg px-3 py-1.5 text-gray-800 text-base font-semibold focus:outline-none" />
        <button type="submit" disabled={busy} className="text-sm font-semibold bg-white text-ayur-green-dark px-3 py-1.5 rounded-lg">{busy ? "…" : "Save"}</button>
        <button type="button" onClick={() => setValue(null)} className="text-sm text-white/80 px-1">Cancel</button>
      </form>
    );
  }
  return (
    <p className="flex items-center gap-2">
      <span className="text-xl font-bold break-words">{name ? `Hello, ${name}` : "Hello!"}</span>
      <button onClick={() => setValue(name || "")} aria-label={name ? "Change your name" : "Add your name"} className="text-white/80 hover:text-white p-1 rounded">
        {name ? <Pencil size={15} /> : <span className="text-xs font-semibold underline">Add your name</span>}
      </button>
    </p>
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
  const contact = account.phoneProved ? `+91 ${account.phone}` : account.email;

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
          <NameLine name={account.name} />
          <p className="text-sm text-white/85 break-all">{contact}</p>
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
