import { createRoot } from "react-dom/client";
import { useLocation } from "./router";
import { AppShell } from "../components/AppShell";
import JobsPage from "../app/page";
import JobDetailPage from "../app/jobs/[id]/page";
import ReceiptPage from "../app/receipt/page";
import HoursPage from "../app/hours/page";
import SettingsPage from "../app/settings/page";

function Route() {
  const loc = useLocation();
  const path = loc.split("?")[0];
  if (path.startsWith("/jobs/")) return <JobDetailPage key={path} />;
  if (path === "/receipt") return <ReceiptPage key={loc} />;
  if (path === "/hours") return <HoursPage key={loc} />;
  if (path === "/settings") return <SettingsPage />;
  return <JobsPage />;
}

function App() {
  return (
    <AppShell>
      <Route />
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
