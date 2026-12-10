export type JobStatus = "active" | "done";

export interface Job {
  id: string;
  name: string;
  customer: string;
  address: string;
  price: number;
  status: JobStatus;
  createdAt: string;
}

export interface Worker {
  id: string;
  name: string;
  rate: number;
  /** Removed workers stay in storage so past hour entries still show a name. */
  archived?: boolean;
  /** Set when this worker has their own login. */
  userId?: string | null;
}

export interface CategorySplit {
  category: string;
  amount: number;
}

export interface LineItem {
  description: string;
  amount: number;
  /** Set when the receipt is split across categories. */
  category?: string;
}

/** A purchase adds to costs; a return (refund) takes money back off. */
export type ReceiptKind = "purchase" | "return";

export interface Receipt {
  id: string;
  /** The job this receipt is for, or null for the truck (gas, maintenance). */
  jobId: string | null;
  /** Missing means "purchase". The total is always stored as a positive number. */
  kind?: ReceiptKind;
  vendor: string;
  date: string; // YYYY-MM-DD
  total: number;
  tax: number;
  category: string;
  /** When set, the receipt total is spread over these categories instead of `category`. */
  splits?: CategorySplit[];
  lineItems?: LineItem[];
  note?: string;
  image?: string; // data URL, or a short-lived link to the stored photo
  /** Where the photo is stored online (online version only). */
  imagePath?: string | null;
  createdAt: string;
}

export interface HourEntry {
  id: string;
  workerId: string;
  jobId: string;
  date: string; // YYYY-MM-DD
  hours: number;
  /** Hourly rate at the time the hours were logged. */
  rate: number;
  note?: string;
  createdAt: string;
}

export interface Appearance {
  /** Main color: header logo, buttons, highlights. */
  brandColor: string;
  /** Second color: progress bars, labor in charts, demo-login button. */
  accentColor: string;
  /** A font name from FONT_OPTIONS. */
  font: string;
}

export interface Settings extends Appearance {
  companyName: string;
  categories: string[];
  /** Company logo: a link to the uploaded image (online) or a small data URL (demo). */
  logoUrl?: string | null;
}

export interface Account {
  id: string;
  name: string;
  email: string;
  companyName: string;
  role?: Role;
  /** Signed in, but not linked to any company (e.g. removed from a team). */
  orphan?: boolean;
  passwordHash?: string;
  createdAt?: string;
}

export const DEFAULT_APPEARANCE: Appearance = {
  brandColor: "#0e5a6b",
  accentColor: "#f2a33a",
  font: "Inter",
};

export type Role = "owner" | "worker";

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

export interface TeamInvite {
  id: string;
  email: string;
  workerId: string | null;
  acceptedAt: string | null;
  createdAt: string;
}

export interface AppData {
  version: 1;
  jobs: Job[];
  workers: Worker[];
  receipts: Receipt[];
  hours: HourEntry[];
  settings: Settings;
  /** The signed-in person's role. Workers only get active jobs (no prices) and their own hours. */
  role?: Role;
  /** For a worker: their own worker record. */
  myWorkerId?: string | null;
  /** Owners only (online version): people with logins and pending invites. */
  team?: { members: TeamMember[]; invites: TeamInvite[] };
}

/** Shape returned by /api/scan-receipt. */
export interface ScanResult {
  vendor: string;
  date: string;
  total: number;
  tax: number;
  suggested_category: string;
  line_items: LineItem[];
  /** True when the receipt is a return or refund. */
  is_return?: boolean;
}

export const DEFAULT_CATEGORIES = [
  "Materials & Parts",
  "Fixtures",
  "Tools",
  "Equipment Rental",
  "Fuel & Travel",
  "Permits & Fees",
  "Subcontractor",
  "Dump/Disposal",
  "Other",
];

/** Categories for truck receipts (not tied to a job). */
export const TRUCK_CATEGORIES = ["Gas", "Maintenance", "Repairs", "Tires", "Insurance & Registration", "Other"];
