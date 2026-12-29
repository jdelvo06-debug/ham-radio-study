"use client";
import { useContext } from "react";
import { LocalRoute } from "./offline";
import Link from "next/link";
import type { ComponentProps } from "react";
export function RouteLink({
  className = "",
  ...props
}: ComponentProps<typeof Link>) {
  const route = useContext(LocalRoute);
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        let prevented = false;
        props.onNavigate?.({
          preventDefault() {
            prevented = true;
            event.preventDefault();
          },
        });
        if (!prevented && typeof props.href === "string" && route(props.href))
          event.preventDefault();
      }}
      className={"route " + className}
      prefetch={false}
      scroll={false}
    />
  );
}
