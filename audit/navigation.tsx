import { useSyncExternalStore, type ComponentProps } from "react";
function subscribe(fn: () => void) {
  window.addEventListener("popstate", fn);
  window.addEventListener("study-route", fn);
  return () => {
    window.removeEventListener("popstate", fn);
    window.removeEventListener("study-route", fn);
  };
}
export function usePathname() {
  return useSyncExternalStore(subscribe, () => location.pathname);
}
const router = {
  push: (path: string) => location.assign(path),
  replace: (path: string) => location.replace(path),
};
export const useRouter = () => router;
export default function Link({
  onNavigate,
  prefetch,
  scroll,
  ...props
}: ComponentProps<"a"> & {
  onNavigate?: (e: { preventDefault: () => void }) => void;
  prefetch?: boolean;
  scroll?: boolean;
}) {
  void prefetch;
  void scroll;
  return (
    <a
      {...props}
      onClick={(e) => {
        if (
          e.button === 0 &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.shiftKey &&
          !e.altKey
        )
          onNavigate?.(e);
      }}
    />
  );
}
