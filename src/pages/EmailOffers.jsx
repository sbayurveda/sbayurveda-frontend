import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mail, CheckCircle2 } from "lucide-react";
import { saveOffersConsent } from "../api/checkoutBridge";
import { useSeo } from "../utils/useSeo";

// Opened from our one-time email to past customers. Opening the link records
// nothing (mail scanners open every link); only pressing a button does.
export default function EmailOffers() {
  useSeo({ title: "Offers by Email", path: "/email-offers", noindex: true });
  const [params] = useSearchParams();
  const o = params.get("o") || "";
  const t = params.get("t") || "";
  const [saving, setSaving] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");

  async function choose(answer) {
    setSaving(answer);
    setError("");
    try {
      await saveOffersConsent({ o, t, answer });
      setDone(answer);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving("");
    }
  }

  if (!o || !t) {
    return (
      <div className="container-px max-w-lg mx-auto py-20 text-center">
        <p className="text-gray-600 mb-6">Please open this page from the link in our email.</p>
        <Link to="/" className="btn-primary px-6 py-3 text-sm">Go to the shop</Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="container-px max-w-lg mx-auto py-20 text-center">
        <CheckCircle2 size={44} className="mx-auto text-ayur-green mb-4" />
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          {done === "yes" ? "Thank you! You're on the list." : "Done. We won't send you offers."}
        </h1>
        <p className="text-gray-600 mb-6">
          {done === "yes"
            ? "We'll email you our best offers and new arrivals. Every email has a link to stop them."
            : "You'll still get emails about your own orders. Changed your mind? You can choose yes below."}
        </p>
        {done === "no" && (
          <button type="button" onClick={() => choose("yes")} disabled={Boolean(saving)} className="btn-primary px-6 py-3 text-sm mb-3">
            Yes, send me offers
          </button>
        )}
        <div><Link to="/" className="text-sm font-semibold text-ayur-green">Continue shopping</Link></div>
      </div>
    );
  }

  return (
    <div className="container-px max-w-lg mx-auto py-16">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 text-center">
        <Mail size={40} className="mx-auto text-ayur-green mb-4" />
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Want our offers by email?</h1>
        <p className="text-gray-600 mb-6">
          Discounts, new arrivals and seasonal deals from SB Ayurveda, a few times a month at most.
          You can stop them anytime.
        </p>
        <div className="flex flex-col gap-3">
          <button type="button" onClick={() => choose("yes")} disabled={Boolean(saving)} className="btn-primary py-3 text-base">
            {saving === "yes" ? "Saving…" : "Yes, send me offers"}
          </button>
          <button
            type="button"
            onClick={() => choose("no")}
            disabled={Boolean(saving)}
            className="py-3 text-sm font-semibold text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50"
          >
            {saving === "no" ? "Saving…" : "No thanks"}
          </button>
        </div>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
