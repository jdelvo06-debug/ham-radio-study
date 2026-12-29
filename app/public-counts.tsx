"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countPublicPages } from "./traffic";

// One deduplicator per document, including Strict Mode remounts.
const observe = countPublicPages();

export function PublicCounts() {
  const path = usePathname();
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") observe(path);
    };
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [path]);
  return null;
}
