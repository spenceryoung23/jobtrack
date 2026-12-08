import type { Appearance } from "./types";
import { DEFAULT_APPEARANCE } from "./types";

export const FONT_OPTIONS = [
  "Inter",
  "Roboto",
  "Source Sans 3",
  "IBM Plex Sans",
  "Barlow",
  "Nunito Sans",
  "Work Sans",
  "Lato",
  "System",
] as const;

export const BRAND_PRESETS = [
  { name: "Teal", value: "#0e5a6b" },
  { name: "Navy", value: "#1e3a8a" },
  { name: "Blue", value: "#1d4ed8" },
  { name: "Forest", value: "#166534" },
  { name: "Charcoal", value: "#334155" },
  { name: "Crimson", value: "#9f1239" },
  { name: "Plum", value: "#6b21a8" },
  { name: "Copper", value: "#9a3412" },
];

export const ACCENT_PRESETS = [
  { name: "Amber", value: "#f2a33a" },
  { name: "Orange", value: "#ea580c" },
  { name: "Yellow", value: "#facc15" },
  { name: "Sky", value: "#38bdf8" },
  { name: "Lime", value: "#84cc16" },
  { name: "Pink", value: "#ec4899" },
  { name: "Silver", value: "#94a3b8" },
];

const LAST_THEME_KEY = "jobtrack:theme";

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Mixes a hex color toward black by `amount` (0–1). Done in JS so older phones without CSS color-mix() still get it. */
export function darken(hex: string, amount = 0.2): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - amount)));
  return "#" + ch.map((v) => v.toString(16).padStart(2, "0")).join("");
}

/** Dark ink on light colors, white on dark ones. */
export function readableOn(hex: string): string {
  return luminance(hex) > 0.42 ? "#0f172a" : "#ffffff";
}

export function isHexColor(s: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(s);
}

function fontStack(font: string): string {
  return font === "System" ? "ui-sans-serif" : `"${font}"`;
}

function loadFont(font: string) {
  if (font === "System" || typeof document === "undefined") return;
  const id = "jobtrack-font-" + font.replace(/\s+/g, "-");
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, "+")}:wght@400;500;600;700;800&display=swap`;
  document.head.appendChild(link);
}

/** Applies an appearance to the whole app via CSS variables. */
export function applyTheme(a: Partial<Appearance>) {
  const t = { ...DEFAULT_APPEARANCE, ...a };
  const brand = isHexColor(t.brandColor) ? t.brandColor : DEFAULT_APPEARANCE.brandColor;
  const accent = isHexColor(t.accentColor) ? t.accentColor : DEFAULT_APPEARANCE.accentColor;
  const root = document.documentElement.style;
  root.setProperty("--color-brand", brand);
  root.setProperty("--color-brand-dark", darken(brand, 0.2));
  root.setProperty("--color-on-brand", readableOn(brand));
  root.setProperty("--color-accent", accent);
  root.setProperty("--color-on-accent", readableOn(accent));
  root.setProperty("--app-font", fontStack(t.font));
  loadFont(t.font);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#f4f6f8");
  try {
    localStorage.setItem(LAST_THEME_KEY, JSON.stringify({ brandColor: brand, accentColor: accent, font: t.font }));
  } catch {
    /* storage unavailable */
  }
}

const LAST_LOGO_KEY = "jobtrack:logo";

/** Remembers the company logo on this device so the login screen can show it. */
export function rememberLogo(url: string | null | undefined) {
  try {
    if (url && url.length < 150_000) localStorage.setItem(LAST_LOGO_KEY, url);
    else localStorage.removeItem(LAST_LOGO_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function lastLogo(): string | null {
  try {
    return localStorage.getItem(LAST_LOGO_KEY);
  } catch {
    return null;
  }
}

/** The look last used on this device, so the login screen matches the company's colors. */
export function lastTheme(): Appearance {
  try {
    const raw = localStorage.getItem(LAST_THEME_KEY);
    if (raw) return { ...DEFAULT_APPEARANCE, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return DEFAULT_APPEARANCE;
}

/** Loads every font option once so the Settings font list can show each one in its own face. */
export function loadFontPreviews() {
  if (typeof document === "undefined" || document.getElementById("jobtrack-font-previews")) return;
  const families = FONT_OPTIONS.filter((f) => f !== "System")
    .map((f) => "family=" + encodeURIComponent(f).replace(/%20/g, "+") + ":wght@400;700")
    .join("&");
  const link = document.createElement("link");
  link.id = "jobtrack-font-previews";
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  document.head.appendChild(link);
}
