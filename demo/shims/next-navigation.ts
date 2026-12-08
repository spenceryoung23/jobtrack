import { useMemo } from "react";
import { navigate, useLocation } from "../router";

export function usePathname(): string {
  return useLocation().split("?")[0];
}

export function useSearchParams(): URLSearchParams {
  const loc = useLocation();
  return useMemo(() => new URLSearchParams(loc.split("?")[1] ?? ""), [loc]);
}

export function useParams<T extends Record<string, string>>(): T {
  const path = usePathname();
  const m = /^\/jobs\/([^/]+)/.exec(path);
  return (m ? { id: decodeURIComponent(m[1]) } : {}) as unknown as T;
}

export function useRouter() {
  return { push: navigate, replace: navigate, back: () => navigate("/"), refresh: () => {}, prefetch: () => {} };
}
