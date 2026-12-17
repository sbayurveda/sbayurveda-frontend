import { create } from "zustand";
import { getAccount, signOut } from "../api/checkoutBridge";

// Who is signed in, as the server sees it. Never saved on the device: the
// server's cookie is the only proof, and no script can read that.
// `on: false` means sign-in isn't offered, and the pages look as they did
// before it existed.
const OFF = { on: false, emailOn: false, signedIn: false };

// Only whether the header had an account button last time, so it doesn't swap
// in front of the customer on every visit while the server is being asked.
const HINT = "sba-account-button";
const readHint = () => { try { return localStorage.getItem(HINT) === "1"; } catch { return false; } };
const saveHint = (on) => { try { localStorage.setItem(HINT, on ? "1" : "0"); } catch { /* private mode */ } };

let asking = null;

export const useAccount = create((set) => ({
  account: OFF,
  loaded: false,
  showButton: readHint(),
  setAccount: (account) => set({ account, loaded: true }),
  // The header and the page under it both ask at once; one request is enough.
  load: () => {
    asking ||= getAccount()
      .then((found) => {
        const account = found || OFF;
        saveHint(account.on);
        set({ account, loaded: true, showButton: account.on });
      })
      .finally(() => { asking = null; });
    return asking;
  },
  leave: async () => {
    await signOut();
    set((s) => ({ account: { on: s.account.on, emailOn: s.account.emailOn, signedIn: false } }));
  },
}));
