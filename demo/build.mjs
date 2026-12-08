// Builds a single self-contained HTML file of JobTrack for hosting as a static demo.
// React loads from cdnjs; everything else (app code, CSS, seed images) is inlined.
// Usage: npm run build:demo  ->  demo/dist/jobtrack-demo.html
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "demo/dist");
mkdirSync(out, { recursive: true });

const shim = (f) => path.join(root, "demo/shims", f);
const swaps = {
  "next/link": shim("next-link.tsx"),
  "next/navigation": shim("next-navigation.ts"),
  "react/jsx-runtime": shim("jsx-runtime.js"),
  "@/lib/scan": path.join(root, "demo/scan-artifact.ts"),
  // The hosted demo can't reach Supabase: always use the on-device store.
  "@/lib/store": path.join(root, "lib/store.local.ts"),
};
const globals = { react: "React", "react-dom": "ReactDOM", "react-dom/client": "ReactDOM" };

const demoPlugin = {
  name: "jobtrack-demo",
  setup(b) {
    b.onResolve({ filter: /^(next\/link|next\/navigation|react\/jsx-runtime|@\/lib\/scan|@\/lib\/store)$/ }, (a) => ({ path: swaps[a.path] }));
    b.onResolve({ filter: /^(react|react-dom|react-dom\/client)$/ }, (a) => ({ path: a.path, namespace: "global" }));
    b.onLoad({ filter: /.*/, namespace: "global" }, (a) => ({ contents: `module.exports = window.${globals[a.path]};`, loader: "js" }));
  },
};

const js = await build({
  entryPoints: [path.join(root, "demo/main.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  write: false,
  logLevel: "warning",
  logOverride: { "unsupported-directive": "silent" },
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [demoPlugin],
  tsconfig: path.join(root, "tsconfig.json"),
});

const cssFile = path.join(out, "app.css");
execFileSync("npx", ["@tailwindcss/cli", "-i", "app/globals.css", "-o", cssFile, "--minify"], { cwd: root, stdio: "inherit" });
const css = readFileSync(cssFile, "utf8");

const html = `<title>JobTrack</title>
<meta name="theme-color" content="#f4f6f8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<style>${css}
:root{color-scheme:light}
header.sticky{top:env(safe-area-inset-top,0px);padding-top:0}
body::before{content:"";position:fixed;inset:0 0 auto;height:env(safe-area-inset-top,0px);z-index:31;background:var(--color-canvas)}
</style>
<div id="root"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
<script>${js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>
`;
writeFileSync(path.join(out, "jobtrack-demo.html"), html);
console.log(`demo/dist/jobtrack-demo.html  ${(html.length / 1024).toFixed(0)} KB`);
