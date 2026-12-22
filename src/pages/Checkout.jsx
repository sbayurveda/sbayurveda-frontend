import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Lock,
  Smartphone,
  Wallet,
  Truck,
  CheckCircle2,
  LocateFixed,
  Loader2,
  Minus,
  Plus,
} from "lucide-react";
import toast from "react-hot-toast";
import { useStore } from "../context/store";
import { useCart } from "../context/useCart";
import { useAccount } from "../context/accountStore";
import { detectCurrentLocation } from "../utils/geolocation";
import { getDeliveryEstimate, DELIVERY_ZONES, zoneForState } from "../utils/pincode";
import { fetchCodRules, isPhoneBlocked } from "../api/codRules";
import { isBridgeConfigured, createPayment, verifyPayment, placeCodOrder, requestCodOtp, reportCheckout } from "../api/checkoutBridge";
import CodOtpDialog from "../components/CodOtpDialog";
import PayOnlineOffer from "../components/PayOnlineOffer";
import { useSeo } from "../utils/useSeo";
import { INDIAN_STATES } from "../data/indianStates";
import { capPhoneInput, cleanPhone } from "../utils/phone";
import { getAttribution } from "../utils/attribution";
import { trackPurchase, trackBeginCheckout } from "../utils/adsTracking";

const PAYMENT_METHODS = [
  { id: "online", label: "Pay Online — UPI / Card / Netbanking", icon: Smartphone },
  { id: "cod", label: "Cash on Delivery", icon: Wallet },
];

// Cash on Delivery is withdrawn by any of three rules, all of them set in the
// console rather than compiled in here: the order value, a product in the cart,
// and the phone number.
//
// Used until the console answers, so a slow settings call cannot leave the
// checkout with no payment options at all. The server enforces every rule
// again, since anything decided here is only a suggestion to whoever is
// holding the browser.
const COD_FALLBACK = { enabled: true, minOrderValue: 300, maxOrderValue: 2200, blockedProductIds: [] };


// Shown above the form once signed in: who as, and the addresses used before.
function SignedInBar({ account, current, onPick, onSignOut }) {
  return (
    <div className="bg-ayur-cream/60 rounded-xl p-3 mb-4 text-sm">
      <p className="text-gray-600">
        Signed in as <span className="font-semibold text-gray-800 break-all">{account.phoneProved ? account.phone : account.email}</span>.{" "}
        <button type="button" onClick={onSignOut} className="font-semibold text-ayur-green">Not you? Sign out</button>
      </p>
      {account.addresses.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {account.addresses.map((a) => {
            const chosen = a.name === current.name && a.phone === current.phone && a.flatBuilding === current.flatBuilding && a.pincode === current.pincode;
            return (
              <button
                key={`${a.name}|${a.phone}|${a.flatBuilding}|${a.pincode}`}
                type="button"
                aria-pressed={chosen}
                onClick={() => onPick(a)}
                className={`text-left text-xs rounded-lg border px-3 py-2 bg-white ${chosen ? "border-ayur-green text-ayur-green-dark" : "border-gray-200 text-gray-600"}`}
              >
                <span className="block font-semibold">{a.name}</span>
                {a.flatBuilding}, {a.city} {a.pincode}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onPick({ name: "", phone: "", pincode: "", flatBuilding: "", area: "", city: "", state: "" })}
            className="text-xs font-semibold text-ayur-green rounded-lg border border-dashed border-ayur-green/40 px-3 py-2"
          >
            + New address
          </button>
        </div>
      )}
    </div>
  );
}

function WhatHappensNext({ placed, cod, total, account }) {
  const different = placed.buyerPhone !== placed.deliveryPhone;
  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-5 mb-6 text-left text-sm text-gray-600 space-y-2 max-w-md mx-auto">
      <p>The courier will call <span className="font-semibold text-gray-800">{placed.deliveryPhone}</span>.</p>
      <p>Order updates go to <span className="font-semibold text-gray-800">{placed.buyerPhone}</span>.</p>
      {cod && different && <p>Please tell them to keep <span className="font-semibold text-gray-800">₹{total}</span> ready.</p>}
      <p>
        {account.signedIn
          ? <>You can see this order any time in <Link to="/account" className="font-semibold text-ayur-green">My Account</Link>.</>
          : <>To see this order on any phone, open <Link to="/account" className="font-semibold text-ayur-green">My Account</Link> and sign in with {placed.buyerPhone}.</>}
      </p>
    </div>
  );
}

export default function Checkout() {
  useSeo({ title: "Secure Checkout", path: "/checkout", noindex: true });

  const { items, mrpTotal, savings, couponDiscount, total } = useCart();
  const clearCart = useStore((s) => s.clearCart);
  const updateQty = useStore((s) => s.updateQty);
  const addOrder = useStore((s) => s.addOrder);
  const appliedCoupon = useStore((s) => s.appliedCoupon);
  const codFee = useStore((s) => s.getCodFee());
  const shippingFeeAmount = useStore((s) => s.getShippingFee());
  const freeShippingThreshold = useStore((s) => s.getFreeShippingThreshold());
  const remainingForFreeShip = Math.max(freeShippingThreshold - total, 0);
  const shippingProgress = Math.min((total / freeShippingThreshold) * 100, 100);
  const shippingFee = total >= freeShippingThreshold ? 0 : shippingFeeAmount;

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    pincode: "",
    flatBuilding: "",
    area: "",
    landmark: "",
    city: "",
    state: "",
  });
  const { account, load: loadAccount, leave: signOut } = useAccount();
  // The buyer's own number, when the parcel goes to someone else. Signed in by
  // phone, that number is already known and never asked for.
  const [otherAccount, setOtherAccount] = useState(false);
  const [accountPhone, setAccountPhone] = useState("");
  const [placed, setPlaced] = useState(null); // { deliveryPhone, buyerPhone, email }
  const filledFromAccount = useRef(false);
  const signedInPhone = account.signedIn && account.phoneProved ? account.phone : "";
  const typedAccountPhone = account.on && otherAccount ? cleanPhone(accountPhone) : "";
  const deliveryPhone = cleanPhone(form.phone);
  const buyerPhone = signedInPhone || typedAccountPhone || deliveryPhone;
  const forSomeoneElse = buyerPhone.length === 10 && deliveryPhone.length === 10 && buyerPhone !== deliveryPhone;

  useEffect(() => { loadAccount(); }, [loadAccount]);

  // Once per visit to checkout, with what was in the basket on arrival.
  const checkoutSent = useRef(false);
  useEffect(() => {
    if (checkoutSent.current || items.length === 0) return;
    checkoutSent.current = true;
    trackBeginCheckout(items, total);
  }, [items, total]);

  const pickAddress = useCallback((a) => {
    const { phone, id: _id, saved: _saved, isDefault: _default, ...rest } = a;
    setForm((f) => ({ ...f, landmark: "", ...rest, phone }));
  }, []);

  // Their last address, once, and never over something already typed.
  useEffect(() => {
    if (!account.signedIn || filledFromAccount.current) return;
    filledFromAccount.current = true;
    setForm((f) => {
      const untouched = !f.name && !f.phone && !f.flatBuilding && !f.pincode;
      const { id: _id, saved: _saved, isDefault: _default, ...first } = account.addresses[0] || { phone: account.phone };
      const start = untouched ? first : {};
      return { ...f, ...start, email: f.email || account.email };
    });
  }, [account]);

  // Promotional email needs the customer's own yes, so this starts unticked.
  const [offersOptIn, setOffersOptIn] = useState(false);
  const [payment, setPayment] = useState("online");
  const [placing, setPlacing] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [deliveryEstimate, setDeliveryEstimate] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [orderTotal, setOrderTotal] = useState(null);
  const [orderPayment, setOrderPayment] = useState(null);
  // Set while a COD customer is being asked for the code we texted them.
  const [otpStep, setOtpStep] = useState(null);
  // So closing that box and pressing Place Order again doesn't cost another SMS.
  const lastOtp = useRef(null);
  const closeOtp = useCallback(() => setOtpStep(null), []);

  const [codConfig, setCodConfig] = useState(COD_FALLBACK);
  const [phoneBlocked, setPhoneBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchCodRules().then((r) => { if (!cancelled) setCodConfig(r); });
    return () => { cancelled = true; };
  }, []);

  // Measured on the goods plus delivery — what the courier would actually be
  // asked to collect, before the COD handling fee is added on top.
  const collectable = total + shippingFee;
  const blockedItem = items.find((i) => codConfig.blockedProductIds.includes(Number(String(i.id).replace(/^wc-/, ""))));

  // Why COD is not on offer, when there is something useful to say. A blocked
  // phone number deliberately produces no message: the option is simply absent,
  // the way it is for an address we do not serve.
  const codRefusal = !codConfig.enabled
    ? "Cash on Delivery isn't available at the moment."
    : blockedItem
      ? `Cash on Delivery isn't available for ${blockedItem.name}.`
      : collectable > codConfig.maxOrderValue
        ? `Cash on Delivery isn't available above ₹${codConfig.maxOrderValue}.`
        : collectable < codConfig.minOrderValue
          ? `Cash on Delivery isn't available below ₹${codConfig.minOrderValue}.`
          : null;

  const codAllowed = !codRefusal && !phoneBlocked;

  // Once a full number is typed, the server is told about the basket, so one
  // reminder can go out if the order isn't finished. Once per number per visit.
  const reportedPhone = useRef("");
  useEffect(() => {
    if (!codConfig.reminder || buyerPhone.length !== 10 || items.length === 0 || reportedPhone.current === buyerPhone) return;
    const t = setTimeout(() => { reportedPhone.current = buyerPhone; reportCheckout(buyerPhone, items); }, 1500);
    return () => clearTimeout(t);
  }, [codConfig.reminder, buyerPhone, items]);
  const paymentMethods = codAllowed
    ? PAYMENT_METHODS
    : PAYMENT_METHODS.filter((m) => m.id !== "cod");

  // A cart can leave the band after COD was already chosen — an item added, or
  // removed, or a coupon applied. Without this the customer keeps a selection
  // the server will refuse.
  useEffect(() => {
    if (!codAllowed && payment === "cod") setPayment("online");
  }, [codAllowed, payment]);

  const finalTotal = total + shippingFee + (payment === "cod" ? codFee : 0);

  function updateField(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  // Asked once a full number is typed, so the option is gone before the
  // customer reaches the payment section rather than disappearing under them.
  // Nothing is shown either way — a refused number is told nothing.
  useEffect(() => {
    const numbers = [...new Set([deliveryPhone, buyerPhone])].filter((p) => p.length === 10);
    let cancelled = false;
    Promise.all(numbers.map(isPhoneBlocked)).then((r) => { if (!cancelled) setPhoneBlocked(r.some(Boolean)); });
    return () => { cancelled = true; };
  }, [deliveryPhone, buyerPhone]);

  async function handlePincodeChange(value) {
    const pincode = value.replace(/\D/g, "").slice(0, 6);
    updateField("pincode", pincode);
    setDeliveryEstimate(null);
    if (pincode.length !== 6) return;

    setCheckingPincode(true);
    try {
      const est = await getDeliveryEstimate(pincode);
      setDeliveryEstimate(est);
      setForm((f) => ({
        ...f,
        city: est.city && !f.city ? est.city : f.city,
        state: est.state && !f.state ? est.state : f.state,
      }));
    } finally {
      setCheckingPincode(false);
    }
  }

  async function handleUseLocation() {
    setDetectingLocation(true);
    try {
      const loc = await detectCurrentLocation();
      setForm((f) => ({
        ...f,
        area: loc.area || f.area,
        city: loc.city || f.city,
        state: loc.state || f.state,
        pincode: loc.pincode || f.pincode,
      }));
      if (loc.pincode) {
        handlePincodeChange(loc.pincode);
      }
      toast.success("Location detected — please check the flat/house number and landmark.");
    } catch (err) {
      toast.error(err.message || "Couldn't detect your location.");
    } finally {
      setDetectingLocation(false);
    }
  }

  function validate() {
    if (!form.name.trim()) return "Please enter your name";
    if (!/^(0091|0|\+91)?\d{10}$/.test(form.phone)) return "Please enter a valid 10-digit phone number";
    if (account.on && otherAccount && !signedInPhone && !/^(0091|0|\+91)?[6-9]\d{9}$/.test(accountPhone)) {
      return "Please enter your own 10-digit mobile number, or use the same number for both";
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return "Please enter a valid email address";
    if (!/^\d{6}$/.test(form.pincode)) return "Please enter a valid 6-digit pincode";
    if (!form.flatBuilding.trim()) return "Please enter your flat/house/building";
    if (!form.area.trim()) return "Please enter your area, street or village";
    if (!form.city.trim()) return "Please enter your town/city";
    if (!form.state.trim()) return "Please select your state";
    return null;
  }

  // The confirmation is much shorter than the form, so without this a phone is
  // left looking at the footer, with the good news out of sight above.
  useEffect(() => {
    if (orderId) window.scrollTo(0, 0);
  }, [orderId]);

  async function placeOrder(e) {
    e.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }

    const customer = {
      name: form.name, phone: cleanPhone(form.phone), email: form.email, pincode: form.pincode,
      flatBuilding: form.flatBuilding, area: form.area, landmark: form.landmark,
      city: form.city, state: form.state,
      ...(forSomeoneElse ? { accountPhone: buyerPhone } : {}),
      offersOptIn,
    };
    const cartItems = items.map((i) => ({ id: i.id, qty: i.qty }));
    const orderItemsForHistory = items.map((i) => ({ name: i.name, qty: i.qty, price: i.price }));

    function finishOrder(id, finalOrderTotal) {
      addOrder({
        id, date: new Date().toISOString(), status: "processing", total: finalOrderTotal,
        payment, email: form.email, items: orderItemsForHistory,
      });
      setOrderId(id);
      setOrderTotal(finalOrderTotal);
      setOrderPayment(payment);
      setPlaced({ deliveryPhone, buyerPhone, email: form.email });
      clearCart();
    }

    // A real order only: reported to Google Ads after it is confirmed, and
    // never able to interrupt the confirmation (trackPurchase swallows errors).
    function finishRealOrder(id, finalOrderTotal) {
      finishOrder(id, finalOrderTotal);
      trackPurchase({ orderId: id, value: finalOrderTotal, items: orderItemsForHistory, payment });
    }

    setPlacing(true);

    // Until the real payment/order bridge server is deployed, fall back to a
    // clearly-simulated order instead of a broken real-payment attempt.
    if (!isBridgeConfigured()) {
      setTimeout(() => {
        finishOrder(`SBA${Date.now().toString().slice(-8)}`, finalTotal);
        setPlacing(false);
      }, 1200);
      return;
    }

    if (payment === "cod") {
      const submit = async (otp) => {
        const result = await placeCodOrder({ items: cartItems, customer, couponCode: appliedCoupon?.code, attribution: getAttribution(), otp });
        setOtpStep(null);
        if (result.signedIn) loadAccount();
        finishRealOrder(String(result.orderNumber || result.orderId), result.total);
      };
      try {
        // The SMS states the amount, so a changed cart needs a new code.
        const same = lastOtp.current?.total === finalTotal ? lastOtp.current.id : undefined;
        const otp = await requestCodOtp({ items: cartItems, couponCode: appliedCoupon?.code, phone: buyerPhone, ...(forSomeoneElse ? { deliveryPhone } : {}), id: same });
        if (otp.required) {
          lastOtp.current = { id: otp.id, total: finalTotal };
          setOtpStep({ otp, phone: buyerPhone, submit });
        } else {
          await submit();
        }
      } catch (err) {
        toast.error(err.message || "Could not place your order. Please try again.");
      } finally {
        setPlacing(false);
      }
      return;
    }

    // Online payment (UPI/Card) via Razorpay
    try {
      const pay = await createPayment({
        items: cartItems,
        couponCode: appliedCoupon?.code,
        // Sent up front so the server can still finish the order from
        // Razorpay's webhook if the customer never returns from their UPI app.
        customer,
        attribution: getAttribution(),
      });
      const rzp = new window.Razorpay({
        key: pay.keyId,
        amount: Math.round(pay.amount * 100),
        currency: pay.currency,
        name: "SB Ayurveda",
        description: "Order Payment",
        order_id: pay.razorpayOrderId,
        prefill: { name: form.name, email: form.email, contact: buyerPhone },
        theme: { color: "#005F33" },
        handler: async (response) => {
          try {
            const result = await verifyPayment({ ...response, customer, items: cartItems, couponCode: appliedCoupon?.code, attribution: getAttribution() });
            finishRealOrder(String(result.orderNumber || result.orderId), result.total);
          } catch (err) {
            toast.error(err.message || "Payment succeeded but we couldn't record your order. Please contact us.");
          } finally {
            setPlacing(false);
          }
        },
        modal: { ondismiss: () => setPlacing(false) },
      });
      rzp.on("payment.failed", () => {
        toast.error("Payment failed. Please try again.");
        setPlacing(false);
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || "Could not start payment. Please try again.");
      setPlacing(false);
    }
  }

  if (items.length === 0 && !orderId) {
    return (
      <div className="container-px max-w-2xl mx-auto py-16 text-center text-gray-500">
        <p className="mb-4">Your cart is empty.</p>
        <Link to="/category/popular" className="btn-primary px-5 py-2 text-sm">
          Shop Now
        </Link>
      </div>
    );
  }

  if (orderId) {
    return (
      <div className="container-px max-w-2xl mx-auto py-16 text-center">
        <CheckCircle2 size={56} className="mx-auto text-ayur-green mb-4" />
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Order Placed Successfully!</h1>
        <p className="text-gray-500 mb-1">
          Order ID: <span className="font-semibold text-gray-700">{orderId}</span>
        </p>
        <p className="text-gray-500 mb-6">
          Payment: {orderPayment === "cod" ? "Cash on Delivery" : orderPayment?.toUpperCase()} ·
          Total: ₹{orderTotal}
        </p>
        {orderPayment === "cod" && isBridgeConfigured() && (
          <PayOnlineOffer orderId={orderId} phone={placed.buyerPhone} />
        )}
        {account.on && <WhatHappensNext placed={placed} cod={orderPayment === "cod"} total={orderTotal} account={account} />}
        <p className="text-sm text-gray-500 mb-8">
          We've sent an order confirmation to your email. Our team will dispatch it today —
          expect delivery within 2-4 business days.
        </p>
        {account.on && (
          <Link to={`/track-order?order=${encodeURIComponent(orderId)}`} className="btn-primary px-6 py-3 text-sm inline-block">
            Track this order
          </Link>
        )}
        <Link to="/" className={account.on ? "block mt-4 text-sm font-semibold text-ayur-green" : "btn-primary px-6 py-3 text-sm"}>
          Continue Shopping
        </Link>
      </div>
    );
  }

  // Highlights the customer's own row in the delivery-timeline list. The pincode
  // lookup is authoritative; the state dropdown is the fallback for someone who
  // filled the address in before the pincode resolved.
  const activeZoneKey = deliveryEstimate?.zoneKey || zoneForState(form.state)?.key || null;

  return (
    <div className="container-px max-w-6xl mx-auto py-8">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Secure Checkout</h1>

      {otpStep && (
        <CodOtpDialog
          phone={otpStep.phone}
          otp={otpStep.otp}
          offerSignIn={account.on && !account.signedIn}
          onClose={closeOtp}
          onSubmit={(answer) => otpStep.submit(
            answer.skip && otpStep.otp.unsent ? undefined : { id: otpStep.otp.id, ...answer }
          )}
          onResend={async () => {
            const otp = await requestCodOtp({ id: otpStep.otp.id, phone: otpStep.phone });
            // Nothing could be sent, so let them finish without a code.
            const next = otp.required ? otp : { ...otpStep.otp, resendIn: 0, canSkip: true, unsent: true };
            setOtpStep((step) => step && { ...step, otp: next });
            return next;
          }}
        />
      )}

      <div className="grid lg:grid-cols-[1fr_380px] gap-8">
        <form onSubmit={placeOrder} className="space-y-6 order-2 lg:order-none">
          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-800">Shipping Details</h2>
              <button
                type="button"
                onClick={handleUseLocation}
                disabled={detectingLocation}
                className="flex items-center gap-1.5 text-xs font-semibold text-ayur-green bg-ayur-cream hover:bg-amber-100 rounded-full px-3 py-1.5 disabled:opacity-60"
              >
                {detectingLocation ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <LocateFixed size={14} />
                )}
                {detectingLocation ? "Detecting..." : "Use My Current Location"}
              </button>
            </div>
            {account.signedIn && (
              <SignedInBar account={account} current={form} onPick={pickAddress} onSignOut={signOut} />
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Full Name *"
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30 sm:col-span-2"
              />
              <div>
                <input
                  value={form.phone}
                  onChange={(e) => updateField("phone", capPhoneInput(e.target.value))}
                  placeholder={!account.on ? "10-digit Phone Number *" : otherAccount && !signedInPhone ? "Receiver's Mobile Number *" : "Mobile Number *"}
                  aria-label={otherAccount && !signedInPhone ? "Receiver's mobile number" : "Mobile number"}
                  inputMode="numeric"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
                />
                {account.on && (
                  <p className="text-xs text-gray-500 mt-1">
                    {signedInPhone
                      ? "The courier will call this number."
                      : otherAccount
                        ? "The courier will call this number for delivery."
                        : "Your account will be created using this number. The courier will call it too."}
                  </p>
                )}
                {account.on && !signedInPhone && !otherAccount && (
                  <p className="text-xs text-gray-500 mt-1">
                    Ordering for someone else?{" "}
                    <button type="button" onClick={() => setOtherAccount(true)} className="font-semibold text-ayur-green">
                      Add your own number too
                    </button>
                  </p>
                )}
              </div>
              {account.on && !signedInPhone && otherAccount && (
                <div>
                  <input
                    value={accountPhone}
                    onChange={(e) => setAccountPhone(capPhoneInput(e.target.value))}
                    placeholder="Your Mobile Number *"
                    aria-label="Your mobile number"
                    inputMode="numeric"
                    autoFocus
                    className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    We'll send your OTP and order updates here, and you can sign in with it. The courier won't call this number.{" "}
                    <button type="button" onClick={() => setOtherAccount(false)} className="font-semibold text-ayur-green">
                      Use the same number for both
                    </button>
                  </p>
                </div>
              )}
              <div className={otherAccount && !signedInPhone ? "sm:col-span-2" : ""}>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="Email Address *"
                  aria-label="Email address"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
                />
                {account.on && (
                  <p className="text-xs text-gray-500 mt-1">
                    For your order confirmation{account.emailOn ? ", and you can sign in with it too" : ""}.
                  </p>
                )}
                <label className="mt-2 flex items-start gap-2 text-xs text-gray-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={offersOptIn}
                    onChange={(e) => setOffersOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-ayur-green"
                  />
                  <span>Email me offers and new arrivals from SB Ayurveda. You can unsubscribe anytime.</span>
                </label>
              </div>
              {account.on && forSomeoneElse && payment === "cod" && (
                <p className="sm:col-span-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Ordering for someone else? Please tell them to keep ₹{finalTotal} ready for the courier.
                </p>
              )}
              <div className="sm:col-span-2">
                <input
                  value={form.pincode}
                  onChange={(e) => handlePincodeChange(e.target.value)}
                  placeholder="Pincode *"
                  inputMode="numeric"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
                />
                {checkingPincode && (
                  <p className="text-xs text-gray-400 mt-1 flex items-center gap-1.5">
                    <Loader2 size={12} className="animate-spin" /> Checking delivery estimate...
                  </p>
                )}
                {!checkingPincode && deliveryEstimate && (
                  <p className="text-xs text-ayur-green-dark font-medium mt-1 flex items-center gap-1.5">
                    <Truck size={12} />
                    {deliveryEstimate.guessed || !deliveryEstimate.state
                      ? `Estimated delivery in ${deliveryEstimate.days.min}-${deliveryEstimate.days.max} business days`
                      : `Estimated delivery to ${deliveryEstimate.state}: ${deliveryEstimate.days.min}-${deliveryEstimate.days.max} business days`}
                  </p>
                )}
              </div>
              <input
                value={form.flatBuilding}
                onChange={(e) => updateField("flatBuilding", e.target.value)}
                placeholder="Flat, House no., Building, Company, Apartment *"
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30 sm:col-span-2"
              />
              <input
                value={form.area}
                onChange={(e) => updateField("area", e.target.value)}
                placeholder="Area, Street, Sector, Village *"
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30 sm:col-span-2"
              />
              <input
                value={form.landmark}
                onChange={(e) => updateField("landmark", e.target.value)}
                placeholder="Landmark (optional) e.g. near Apollo Hospital"
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30 sm:col-span-2"
              />
              <input
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                placeholder="Town/City *"
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30"
              />
              <select
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ayur-green/30 bg-white text-gray-700 min-w-0"
              >
                <option value="">Choose a state *</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card">
            <h2 className="font-semibold text-gray-800 mb-1">Delivery Timelines</h2>
            <p className="text-xs text-gray-500 mb-3">
              Business days from dispatch. Your region is highlighted once we have your pincode or state.
            </p>
            <ul className="space-y-1.5">
              {DELIVERY_ZONES.map((zone) => {
                const mine = zone.key === activeZoneKey;
                return (
                  <li
                    key={zone.key}
                    className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-lg px-3 py-2 text-sm ${
                      mine
                        ? "bg-ayur-green/10 text-ayur-green-dark font-medium"
                        : "text-gray-600"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {mine && <Truck size={13} />}
                      {zone.label}
                    </span>
                    <span>
                      Delivery expected in {zone.days.min}-{zone.days.max} days
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card">
            <h2 className="font-semibold text-gray-800 mb-4">Payment Method</h2>
            {codRefusal && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mb-2.5 leading-relaxed">
                {codRefusal} Please pay online to place this order.
              </p>
            )}
            <div className="space-y-2">
              {paymentMethods.map((m) => (
                <label
                  key={m.id}
                  className={`flex items-center gap-3 border rounded-lg px-4 py-3 cursor-pointer transition-colors ${
                    payment === m.id
                      ? "border-ayur-green bg-ayur-cream/50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={payment === m.id}
                    onChange={() => setPayment(m.id)}
                    className="accent-ayur-green"
                  />
                  <m.icon size={18} className="text-ayur-green" />
                  <span className="text-sm font-medium text-gray-700 flex-1">{m.label}</span>
                  {m.id === "cod" && (
                    <span className="text-xs text-amber-600 font-medium">+₹{codFee} fee</span>
                  )}
                  {m.id !== "cod" && codAllowed && codFee > 0 && (
                    <span className="text-xs font-semibold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">Save ₹{codFee}</span>
                  )}
                </label>
              ))}
            </div>
            {payment === "cod" && (
              <p className="text-xs text-gray-500 mt-2">
                💡 Pay online and save ₹{codFee}: no COD fee, and faster processing.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={placing}
            className="btn-primary w-full py-3.5 text-sm disabled:opacity-60"
          >
            {placing ? "Placing Order..." : `PLACE ORDER — ₹${finalTotal}`}
          </button>
          {codConfig.reminder && (
            <p className="text-[11px] text-gray-400 text-center -mt-1">If you don't finish your order, we may send one SMS reminder.</p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-gray-500 pt-2">
            <span className="flex items-center gap-1"><Lock size={13} /> SSL Secured</span>
            <span className="flex items-center gap-1"><ShieldCheck size={13} /> Razorpay Protected</span>
            <span className="flex items-center gap-1"><Truck size={13} /> 100% Money Back</span>
          </div>
        </form>

        {/* Order summary */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 shadow-card h-fit order-1 lg:order-none">
          <h2 className="font-semibold text-gray-800 mb-4">Order Summary</h2>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1 mb-4">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 text-sm">
                <img src={item.image} alt="" className="w-10 h-10 rounded object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="line-clamp-1 font-medium text-gray-700">{item.name}</p>
                  <div className="flex items-center border border-gray-200 rounded-md w-fit mt-1">
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, item.qty - 1)}
                      className="p-1 hover:bg-gray-50"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="w-6 text-center text-xs font-medium">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, item.qty + 1)}
                      className="p-1 hover:bg-gray-50"
                      aria-label="Increase quantity"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
                <span className="font-semibold text-gray-700 shrink-0">₹{item.price * item.qty}</span>
              </div>
            ))}
          </div>
          <div className="text-sm space-y-1.5 border-t border-gray-100 pt-3">
            <div className="flex justify-between text-gray-500">
              <span>MRP Total</span>
              <span className="line-through">₹{mrpTotal}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Product Discount</span>
              <span className="text-green-600">-₹{savings}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-gray-500">
                <span>Coupon Discount</span>
                <span className="text-green-600">-₹{couponDiscount}</span>
              </div>
            )}
            {shippingFee > 0 && (
              <div className="flex justify-between text-gray-500">
                <span>Delivery Charges</span>
                <span>+₹{shippingFee}</span>
              </div>
            )}
            {payment === "cod" && (
              <div className="flex justify-between text-gray-500">
                <span>COD Fee</span>
                <span>+₹{codFee}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base pt-2 border-t border-gray-100">
              <span>Total Payable</span>
              <span className="text-ayur-green">₹{finalTotal}</span>
            </div>
          </div>

          <div className="bg-ayur-cream/60 border border-ayur-gold/30 rounded-xl px-3 py-2.5 mt-4">
            {remainingForFreeShip > 0 ? (
              <p className="text-xs font-medium text-ayur-green-dark mb-1.5">
                Add ₹{remainingForFreeShip} more & get FREE Shipping! 🚚
              </p>
            ) : (
              <p className="text-xs font-semibold text-ayur-green-dark mb-1.5">
                🎉 You've unlocked FREE Shipping!
              </p>
            )}
            <div className="h-1.5 bg-white rounded-full overflow-hidden">
              <div
                className="h-full bg-ayur-green transition-all duration-500"
                style={{ width: `${shippingProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
