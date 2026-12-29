import { createRoot } from "react-dom/client";
import Station from "../app/station";
import { DownloadPage } from "../app/download-pages";
import { usePathname } from "./navigation";
declare const SHOW_SUPPORT: boolean;
function Offline() {
  const path = usePathname();
  return (
    <Station signed={false} support={SHOW_SUPPORT}>
      <DownloadPage path={path} />
    </Station>
  );
}
try {
  document.documentElement.dataset.theme =
    localStorage.getItem("study-appearance") || "system";
} catch {}
createRoot(document.getElementById("study")!).render(<Offline />);
