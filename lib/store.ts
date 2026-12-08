/**
 * JobTrack data store: every screen reads and writes through these functions.
 *
 * - With NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY set,
 *   data and logins live in Supabase (lib/store.supabase.ts).
 * - Without them, the app runs in on-device demo mode (lib/store.local.ts).
 *
 * The hosted single-file demo build swaps this file for store.local.ts directly.
 */
import * as local from "./store.local";
import * as online from "./store.supabase";

const useOnline = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
const b: typeof local = useOnline ? online : local;

export { StoreError } from "./errors";
export const ONLINE = useOnline;
export const DEMO_LOGIN = b.DEMO_LOGIN;
export const features = b.features;

export const {
  getSession,
  subscribeSession,
  subscribe,
  getSnapshot,
  signIn,
  signInDemo,
  signUp,
  signOut,
  sendLoginLink,
  sendPasswordReset,
  updatePassword,
  inviteWorker,
  resendInvite,
  cancelInvite,
  removeMember,
  addJob,
  updateJob,
  deleteJob,
  addReceipt,
  updateReceipt,
  deleteReceipt,
  addHours,
  updateHours,
  deleteHours,
  addWorker,
  updateWorker,
  removeWorker,
  updateSettings,
  setLogo,
  removeLogo,
  addCategory,
  renameCategory,
  resetDemoData,
} = b;
