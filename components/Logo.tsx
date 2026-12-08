import { WrenchIcon } from "./icons";

/** Company mark: the uploaded logo if there is one, otherwise a brand tile with a wrench. */
export function Logo({ size = 36, src }: { size?: number; src?: string | null }) {
  if (src) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] bg-white ring-1 ring-line"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Company logo" className="h-full w-full object-contain p-[8%]" />
      </span>
    );
  }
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
