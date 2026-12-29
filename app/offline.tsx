"use client";
import { useEffect, useState, createContext, useContext } from "react";
import { studyPaths } from "./paths";

type Version = { version?: string; installed?: string; error?: boolean };
function message(worker: ServiceWorker, action: string): Promise<Version> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => {
      channel.port1.close();
      reject();
    }, 160000);
    channel.port1.onmessage = (e) => {
      clearTimeout(timeout);
      channel.port1.close();
      if (e.data.error) reject();
      else resolve(e.data);
    };
    worker.postMessage(action, [channel.port2]);
  });
}
async function manager(action: string) {
  if (!navigator.serviceWorker || !navigator.locks) throw Error();
  const registration =
    action === "download"
      ? await navigator.serviceWorker.register("/study-sw.js", {
          updateViaCache: "none",
        })
      : await navigator.serviceWorker.getRegistration("/");
  if (!registration) return {};
  if (action === "check") await registration.update();
  const worker =
    registration.installing ?? registration.waiting ?? registration.active;
  if (!worker) throw Error();
  if (worker.state !== "activated")
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(reject, 20000);
      worker.addEventListener("statechange", () => {
        if (worker.state === "activated" || worker.state === "redundant") {
          clearTimeout(timer);
          if (worker.state === "activated") resolve();
          else reject();
        }
      });
    });
  return message(worker, action);
}

type Pages = typeof import("./download-pages");
export const LocalRoute = createContext<
  (path: string, replace?: boolean) => boolean
>(() => false);
type Download = {
  info: Version;
  busy: boolean;
  failure: boolean;
  connected: boolean;
  run: (action: string) => void;
};
export const DownloadContext = createContext<Download | null>(null);

function controlled() {
  try {
    return !!navigator.serviceWorker?.controller;
  } catch {
    return false;
  }
}

export function useDownload() {
  const [connected, online] = useState(true),
    [info, setInfo] = useState<Version | null>(null),
    [failure, fail] = useState(false),
    [busy, working] = useState(false);
  const [pages, load] = useState<Pages | "failed" | null>(null),
    [local, stay] = useState(false),
    [cold, boot] = useState(false);
  // A verified package and this document's Next chunks have separate
  // lifetimes. Keep the selected route and account mounted while chunks load.
  const needPages = !cold && (local || !!info?.installed);
  useEffect(() => {
    if (!needPages || pages !== null) return;
    let active = true;
    Promise.all([import("./download-pages"), import("./question")]).then(
      ([module]) => {
        if (active) load(module);
      },
      () => {
        if (active) load("failed");
      },
    );
    return () => {
      active = false;
    };
  }, [needPages, pages]);

  async function run(action: string) {
    working(true);
    fail(false);
    try {
      const result = await manager(action);
      setInfo(result);
      if (action === "download") load((old) => (old === "failed" ? null : old));
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    // Some browsers deny the serviceWorker getter in private or partitioned contexts.
    let service: ServiceWorkerContainer | undefined;
    try {
      service = navigator.serviceWorker;
    } catch {}
    const update = () => online(navigator.onLine);
    const refresh = () => {
      void run("status");
    };
    const init = () => {
      update();
      boot(!!document.documentElement.dataset.downloaded);
      refresh();
    };
    const timer = setTimeout(init, 0);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    service?.addEventListener("controllerchange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      service?.removeEventListener("controllerchange", refresh);
    };
  }, []);
  function route(path: string, replace = false) {
    if (!studyPaths.includes(path)) {
      if (!navigator.onLine) {
        window.alert("Connect to the internet to open this page.");
        return true;
      }
      if (local || cold) {
        location.assign(path);
        return true;
      }
      return false;
    }
    // A failed Next route request can trigger a document navigation, losing
    // the verified tab and its account scope. onLine cannot detect that outage.
    // An active worker may already serve the guest shell before its first
    // status reply arrives. Use in-tab routing during that window too.
    const guarded = info === null ? controlled() : !!info.installed;
    if (!cold && !local && !guarded) {
      if (navigator.onLine) return false;
      window.alert(
        "Offline navigation needs the course download. Keep this tab open and reconnect to continue.",
      );
      return true;
    }
    stay(true);
    if (replace) history.replaceState(null, "", path);
    else history.pushState(null, "", path);
    window.dispatchEvent(new Event("study-route"));
    return true;
  }
  return {
    route,
    cold,
    local,
    Page: local && pages && pages !== "failed" ? pages.DownloadPage : null,
    startupFailed: needPages && pages === "failed",
    retryPages: () => load(null),
    context: {
      info: info ?? {},
      busy: busy || (needPages && pages === null),
      failure,
      connected,
      run,
    },
  };
}

export function DownloadPanel() {
  const state = useContext(DownloadContext);
  if (!state) return null;
  const {
    info: { installed, version },
    busy,
    failure,
    connected,
    run,
  } = state;
  return (
    <section className="panel plan" id="offline">
      <h2>Offline study</h2>
      <p>
        Download all 35 lessons, diagrams, questions, quizzes, exams, flashcards
        and eight labs. Use your browser’s Install or Add to Home Screen option,
        then download here in that window.
      </p>
      <p>
        Keep a signed-in tab open to queue answers and sync on reconnect.
        Opening the site again offline starts a separate guest session. Sign-in,
        account checks and external links need a connection.
      </p>
      <p role="status">
        {busy
          ? "Checking study materials…"
          : failure
            ? "Couldn’t verify the download. Check storage, connection and browser support, then retry."
            : installed
              ? "Saved on this device · " +
                installed +
                (version !== installed ? " · Update available" : "")
              : "No download on this device."}
      </p>
      <div className="actions">
        <button
          className="primary"
          disabled={busy || !connected}
          onClick={() => run("download")}
        >
          {installed
            ? version !== installed
              ? "Download update"
              : "Refresh download"
            : "Download offline course"}
        </button>
        {installed && (
          <>
            <button disabled={busy || !connected} onClick={() => run("check")}>
              Check for updates
            </button>
            <button disabled={busy} onClick={() => run("remove")}>
              Remove download
            </button>
          </>
        )}
      </div>
      <small>
        Updates apply on the next offline launch. Removing materials leaves your
        progress intact. Browsers can evict downloads when space is low.
      </small>
    </section>
  );
}
