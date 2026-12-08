import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { navigate } from "../router";

export default function Link({
  href,
  onClick,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  return (
    <a
      {...rest}
      href={href}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(e);
        e.preventDefault();
        navigate(href);
      }}
    />
  );
}
