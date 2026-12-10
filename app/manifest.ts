import type { MetadataRoute } from "next";

// Lets phones save JobTrack to the home screen with its own name, icon and colors.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JobTrack",
    short_name: "JobTrack",
    description: "Job costing for plumbing companies: receipts, hours, and profit per job.",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f6f8",
    theme_color: "#0e5a6b",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
