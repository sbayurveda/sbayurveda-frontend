import { useEffect } from "react";
import { Link, Navigate } from "react-router-dom";
import { UserCircle, Loader2 } from "lucide-react";
import { useAccount } from "../context/accountStore";
import { useSeo } from "../utils/useSeo";
import SignIn from "../components/SignIn";
import AccountPanel from "../components/AccountPanel";

export default function Account() {
  const { account, loaded, load } = useAccount();
  useEffect(() => { load(); }, [load]);
  useSeo({ title: "My Account", path: "/account", noindex: true });

  if (loaded && !account.on) return <Navigate to="/track-order" replace />;

  return (
    <div className="container-px max-w-5xl mx-auto py-10">
      {/* Signed in, the green card says who they are; the heading stays for screen readers. */}
      <div className={account.signedIn ? "sr-only" : "flex items-center gap-3 mb-6"}>
        <UserCircle size={28} className="text-ayur-green" />
        <div>
          <h1 className="text-2xl font-bold text-gray-800">My Account</h1>
          <p className="text-sm text-gray-500">Orders, payments, addresses and help</p>
        </div>
      </div>
      {!loaded ? (
        <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Loading…</p>
      ) : account.signedIn ? (
        <AccountPanel />
      ) : (
        <>
          <SignIn />
          <p className="text-sm text-gray-500">
            Only want to check one order?{" "}
            <Link to="/track-order" className="font-semibold text-ayur-green">Track it with your order number</Link>
          </p>
        </>
      )}
    </div>
  );
}
