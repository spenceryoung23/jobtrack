import { WrenchIcon } from "./icons";

/** Company mark: brand tile with a wrench and an accent dot. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-[28%] bg-brand text-on-brand shadow-sm shadow-brand/30"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <WrenchIcon size={Math.round(size * 0.52)} strokeWidth={2.25} />
      <span className="absolute rounded-full bg-accent ring-2 ring-brand" style={{ width: size * 0.22, height: size * 0.22, top: size * 0.14, right: size * 0.14 }} />
    </span>
  );
}
