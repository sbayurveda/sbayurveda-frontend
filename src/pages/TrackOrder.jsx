import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { UserCircle, ShoppingBag, ExternalLink, ChevronDown } from "lucide-react";
import { useStore } from "../context/store";
import { isBridgeConfigured, getOrderStatus } from "../api/checkoutBridge";
import { useAccount } from "../context/accountStore";
import { useSeo } from "../utils/useSeo";
import PayLinkResult from "../components/PayLinkResult";
import PayLinkOpen from "../components/PayLinkOpen";
import BasketLinkOpen from "../components/BasketLinkOpen";
import SignIn from "../components/SignIn";
import AccountPanel from "../components/AccountPanel";
import OrdersTable, { statusMeta } from "../components/OrdersTable";
import OrderStages, { hasStages } from "../components/OrderStages";

function MyOrdersPanel() {
  const orders = useStore((s) => s.orders);
  const updateOrderStatus = useStore((s) => s.updateOrderStatus);
  const signInOffered = useAccount((s) => s.account.on);
  const [syncing, setSyncing] = useState(isBridgeConfigured());
  // Someone arriving from the "shipped" SMS gets the form open and filled in,
  // unless this device already lists that order.
  const [params] = useSearchParams();
  const [showTrackById, setShowTrackById] = useState(() => {
    const wanted = params.get("order");
    return Boolean(wanted) && !orders.some((o) => String(o.id) === wanted);
  });

  useEffect(() => {
    if (!isBridgeConfigured() || orders.length === 0) {
      setSyncing(false);
      return;
    }
    let cancelled = false;
    Promise.all(
      orders.map((o) =>
        getOrderStatus(o.id, o.email)
          .then(({ order }) => {
            if (cancelled) return;
            updateOrderStatus(o.id, {
              status: order.status,
              total: order.total,
              totalTax: order.totalTax,
              shippingTotal: order.shippingTotal,
              feeTotal: order.feeTotal,
              trackingUrl: order.trackingUrl,
              paymentLabel: order.paymentMethodTitle,
              items: order.items.map((i) => ({ name: i.name, qty: i.qty, total: i.total })),
              billingState: order.billing?.state,
              billingAddress: order.billing
                ? {
                    name: `${order.billing.first_name} ${order.billing.last_name}`.trim(),
                    line: [order.billing.address_1, order.billing.city, order.billing.state, order.billing.postcode]
                      .filter(Boolean)
                      .join(", "),
                  }
                : undefined,
            });
          })
          .catch(() => {
            /* order may have been placed before the bridge existed, or is a guest ID we can't look up — keep local data */
          })
      )
    ).finally(() => !cancelled && setSyncing(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trackByIdToggle = (
    <button
      onClick={() => setShowTrackById((v) => !v)}
      className="flex items-center gap-1.5 text-sm font-medium text-ayur-green mb-4"
    >
      Looking for an order from another device? Track it here
      <ChevronDown size={15} className={`transition-transform ${showTrackById ? "rotate-180" : ""}`} />
    </button>
  );

  if (signInOffered) {
    return orders.length > 0 && (
      <div className="mb-6">
        <h2 className="font-semibold text-gray-800 mb-3">Orders placed on this device</h2>
        <OrdersTable orders={orders} syncing={syncing} cards openId={params.get("order")} />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div>
        {trackByIdToggle}
        {showTrackById && (
          <div className="mb-6">
            <TrackByIdPanel />
          </div>
        )}
        <div className="bg-white border border-gray-100 rounded-2xl p-10 shadow-card text-center">
          <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 mb-4">You haven't placed any orders on this device yet.</p>
          <Link to="/category/popular" className="btn-primary px-5 py-2 text-sm">
            Shop Now
          </Link>
          <p className="text-xs text-gray-400 mt-4">
            Note: orders are currently stored on this device/browser only. Cross-device order
            history will be available once account sync goes live.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {trackByIdToggle}
      {showTrackById && (
        <div className="mb-6">
          <TrackByIdPanel />
        </div>
      )}
      <OrdersTable orders={orders} syncing={syncing} />
    </div>
  );
}

function TrackByIdPanel() {
  const signInOffered = useAccount((s) => s.account.on);
  // The link in our "shipped" SMS carries the order number.
  const [params] = useSearchParams();
  const [orderId, setOrderId] = useState(() => (params.get("order") || "").replace(/\D/g, "").slice(0, 10));
  const [contact, setContact] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleTrack(e) {
    e.preventDefault();
    if (!orderId.trim() || !contact.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      if (!isBridgeConfigured()) throw new Error("Order lookup isn't available yet — please contact us on WhatsApp with your order ID.");
      const { order } = await getOrderStatus(orderId.trim(), contact.trim());
      setResult(order);
    } catch (err) {
      setError(err.message || "Couldn't find that order.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-card">
      <h2 className="font-semibold text-gray-800 mb-1">{signInOffered ? "Or track one order" : "Track an Order by ID"}</h2>
      <p className="text-sm text-gray-500 mb-4">
        Enter the order ID and the phone number or email used on that order — both are needed so
        we only show order details to whoever actually placed it.
      </p>
      <form onSubmit={handleTrack} className="space-y-2 mb-6">
        <input
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
          placeholder="Order ID, e.g. 9684"
          className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
        />
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Phone number or email used on the order"
          className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
        />
        <button disabled={loading} className="btn-primary w-full py-2.5 text-sm disabled:opacity-60">
          {loading ? "Checking..." : "Track"}
        </button>
      </form>

      {error && <p className="text-sm text-red-500">{error}</p>}

      {result && (
        <div>
          <p className="text-sm text-gray-500 mb-2">
            Order <span className="font-semibold text-gray-700">#{result.id}</span> — Status:{" "}
            <span className={`badge ${statusMeta(result.status).className}`}>{statusMeta(result.status).label}</span>
          </p>
          {signInOffered && hasStages(result.status) && <div className="my-4"><OrderStages status={result.status} /></div>}
          {result.trackingUrl && (
            <a
              href={result.trackingUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-sm font-semibold text-blue-700 mt-2"
            >
              Track with courier <ExternalLink size={13} />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackOrder() {
  const deviceOrders = useStore((s) => s.orders);
  const { account, load } = useAccount();
  const [params] = useSearchParams();
  const wanted = params.get("order");
  // Straight after ordering, or from our SMS, they came for one order. If this
  // device has it, show it before asking for anything.
  const onDevice = Boolean(wanted) && deviceOrders.some((o) => String(o.id) === wanted);
  const notTheirs = account.signedIn && Boolean(wanted) && !account.orders.some((o) => o.id === wanted);
  useEffect(() => { load(); }, [load]);

  useSeo({ title: "Track My Order", path: "/track-order", noindex: true });

  return (
    <div className="container-px max-w-5xl mx-auto py-10">
      <div className="flex items-center gap-3 mb-6">
        <UserCircle size={28} className="text-ayur-green" />
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            {account.on ? "Track My Order" : <>My Orders {deviceOrders.length > 0 && `(${deviceOrders.length})`}</>}
          </h1>
          <p className="text-sm text-gray-500">Your order history and live order status</p>
        </div>
      </div>

      <BasketLinkOpen />
      <PayLinkOpen />
      <PayLinkResult />
      {!account.on ? (
        <MyOrdersPanel />
      ) : account.signedIn ? (
        <>
          {notTheirs && <div className="mb-6"><TrackByIdPanel /></div>}
          <AccountPanel openId={wanted} />
        </>
      ) : (
        <>
          {onDevice && <MyOrdersPanel />}
          <div className="grid md:grid-cols-2 gap-x-6 items-start">
            <SignIn />
            <div className="mb-6"><TrackByIdPanel /></div>
          </div>
          {!onDevice && <MyOrdersPanel />}
        </>
      )}
    </div>
  );
}
