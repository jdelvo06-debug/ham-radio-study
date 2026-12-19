import Link from "next/link";
import type { ComponentProps } from "react";
export function RouteLink({
  className = "",
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={"route " + className}
      prefetch={false}
      scroll={false}
    />
  );
}
