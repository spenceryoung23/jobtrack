import type { AppData, HourEntry, Receipt } from "./types";
import { DEFAULT_APPEARANCE, DEFAULT_CATEGORIES } from "./types";
import { daysAgo } from "./format";

/** Draws a fake paper receipt as an SVG data URL so seeded receipts have thumbnails. */
function receiptImage(vendor: string, lines: [string, number][], total: number): string {
  const rows = lines
    .map(
      ([d, a], i) =>
        `<text x="14" y="${78 + i * 18}" font-size="11">${d}</text><text x="186" y="${78 + i * 18}" font-size="11" text-anchor="end">${a.toFixed(2)}</text>`,
    )
    .join("");
  const y = 78 + lines.length * 18 + 10;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="${y + 50}" viewBox="0 0 200 ${y + 50}" font-family="monospace" fill="#222"><rect width="200" height="${y + 50}" fill="#fbfaf5"/><text x="100" y="30" font-size="15" font-weight="bold" text-anchor="middle">${vendor.toUpperCase()}</text><text x="100" y="48" font-size="9" text-anchor="middle">THANK YOU FOR YOUR BUSINESS</text><line x1="10" y1="60" x2="190" y2="60" stroke="#999" stroke-dasharray="3 2"/>${rows}<line x1="10" y1="${y}" x2="190" y2="${y}" stroke="#999" stroke-dasharray="3 2"/><text x="14" y="${y + 22}" font-size="13" font-weight="bold">TOTAL</text><text x="186" y="${y + 22}" font-size="13" font-weight="bold" text-anchor="end">${total.toFixed(2)}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function receipt(
  id: string,
  jobId: string | null,
  vendor: string,
  date: string,
  category: string,
  lines: [string, number][],
  tax: number,
  extra: Partial<Receipt> = {},
): Receipt {
  const sub = lines.reduce((s, [, a]) => s + a, 0);
  const total = Math.round((sub + tax) * 100) / 100;
  return {
    id,
    jobId,
    vendor,
    date,
    total,
    tax,
    category,
    lineItems: lines.map(([description, amount]) => ({ description, amount })),
    image: receiptImage(vendor, lines, total),
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

function hrs(id: string, workerId: string, rate: number, jobId: string, date: string, hours: number, note?: string): HourEntry {
  return { id, workerId, rate, jobId, date, hours, note, createdAt: new Date().toISOString() };
}

export function buildSeed(): AppData {
  const now = new Date().toISOString();
  const jobs = [
    {
      id: "job-sink",
      name: "Kitchen sink & disposal swap",
      customer: "Linda Park",
      address: "412 Maple St",
      price: 1450,
      status: "active" as const,
      createdAt: now,
    },
    {
      id: "job-heater",
      name: "50-gal water heater replacement",
      customer: "Tom Becker",
      address: "88 Ridge Rd",
      price: 2300,
      status: "active" as const,
      createdAt: now,
    },
    {
      id: "job-sewer",
      name: "Main sewer line repair",
      customer: "Hendricks Bakery",
      address: "1200 Commerce Ave",
      price: 5800,
      status: "done" as const,
      createdAt: now,
    },
  ];

  const workers = [
    { id: "w-mike", name: "Mike Torres", rate: 45 },
    { id: "w-danny", name: "Danny Ruiz", rate: 35 },
    { id: "w-sam", name: "Sam Lee (apprentice)", rate: 25 },
  ];

  const receipts: Receipt[] = [
    receipt("r1", "job-sink", "Ferguson", daysAgo(2), "Fixtures", [["Moen pull-down faucet", 249.0], ["Supply lines x2", 18.5]], 21.4),
    receipt(
      "r2",
      "job-sink",
      "Home Depot",
      daysAgo(1),
      "Materials & Parts",
      [["InSinkErator 3/4 HP", 159.0], ["P-trap kit", 14.97], ["Plumber's putty", 6.48], ["PVC fittings", 18.62]],
      15.78,
      {
        lineItems: [
          { description: "InSinkErator 3/4 HP", amount: 159.0, category: "Fixtures" },
          { description: "P-trap kit", amount: 14.97, category: "Materials & Parts" },
          { description: "Plumber's putty", amount: 6.48, category: "Materials & Parts" },
          { description: "PVC fittings", amount: 18.62, category: "Materials & Parts" },
        ],
        splits: [
          { category: "Fixtures", amount: 159.0 },
          { category: "Materials & Parts", amount: 55.85 },
        ],
      },
    ),
    receipt("r3", "job-heater", "Ferguson", daysAgo(4), "Fixtures", [["Rheem 50 gal gas WH", 1149.0], ["Gas flex + fittings", 86.4], ["Expansion tank", 52.0]], 101.6),
    receipt("r4", "job-heater", "City Permits Office", daysAgo(5), "Permits & Fees", [["Water heater permit", 95.0]], 0),
    receipt("r5", "job-heater", "County Transfer Station", daysAgo(3), "Dump/Disposal", [["Appliance disposal", 45.0]], 0),
    receipt("r6", "job-sewer", "Sunbelt Rentals", daysAgo(12), "Equipment Rental", [["Mini excavator 1 day", 595.0], ["Delivery", 55.0]], 0),
    receipt("r7", "job-sewer", "Ferguson", daysAgo(12), "Materials & Parts", [['4" SDR35 pipe 10ft x4', 289.6], ["Fernco couplings x3", 74.85], ["Gravel/bedding", 200.0]], 47.95),
    receipt("r8", "job-sewer", "City Permits Office", daysAgo(14), "Permits & Fees", [["Sewer repair permit", 250.0]], 0),
    receipt("r9", "job-sewer", "Ferguson", daysAgo(10), "Materials & Parts", [["RETURN Fernco coupling", 24.95]], 2.0, { kind: "return" }),
    receipt("r10", null, "Maverik", daysAgo(1), "Gas", [["Unleaded 21.4 gal", 71.48]], 0),
    receipt("r11", null, "Jiffy Lube", daysAgo(6), "Maintenance", [["Oil change, synthetic", 89.99], ["Wiper blades", 24.0]], 7.41),
  ];

  const hours: HourEntry[] = [
    hrs("h1", "w-danny", 35, "job-sink", daysAgo(1), 4, "Pulled old sink, set new disposal"),
    hrs("h2", "w-sam", 25, "job-sink", daysAgo(1), 2),
    hrs("h3", "w-mike", 45, "job-heater", daysAgo(4), 8, "Drain, remove, set new heater"),
    hrs("h4", "w-danny", 35, "job-heater", daysAgo(4), 8),
    hrs("h5", "w-danny", 35, "job-heater", daysAgo(3), 4, "Venting fix, code issue"),
    hrs("h6", "w-sam", 25, "job-heater", daysAgo(3), 4),
    hrs("h7", "w-mike", 45, "job-sewer", daysAgo(12), 8, "Dig and expose line"),
    hrs("h8", "w-danny", 35, "job-sewer", daysAgo(12), 8),
    hrs("h9", "w-sam", 25, "job-sewer", daysAgo(12), 8),
    hrs("h10", "w-mike", 45, "job-sewer", daysAgo(11), 6, "Replace section, backfill"),
  ];

  return {
    version: 1,
    jobs,
    workers,
    receipts,
    hours,
    settings: { companyName: "Rivera Plumbing", categories: [...DEFAULT_CATEGORIES], ...DEFAULT_APPEARANCE },
  };
}

/** Starting data for a brand-new account. */
export function buildEmpty(companyName: string): AppData {
  return {
    version: 1,
    jobs: [],
    workers: [],
    receipts: [],
    hours: [],
    settings: { companyName, categories: [...DEFAULT_CATEGORIES], ...DEFAULT_APPEARANCE },
  };
}
