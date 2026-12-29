"use client";
import {
  LayoutDashboard,
  BookOpen,
  Layers,
  ClipboardCheck,
  RadioTower,
  AudioLines,
  LibraryBig,
  NotebookText,
  Settings2,
  Menu,
  X,
  UserRound,
} from "lucide-react";
import {
  Actions,
  State,
  Summary,
  expired,
  finish,
  finishAtDeadline,
  fresh,
  groups,
  schema,
} from "./model";
import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  useContext,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { useDownload, DownloadContext, LocalRoute } from "./offline";
import { usePathname, useRouter } from "next/navigation";
import { External, links } from "./external";
import { destination, paths, project, labs } from "./paths";
import { RouteLink } from "./route-link";
import { Countdown } from "./countdown";
import { key as guest } from "./storage";
import { call, changeAccount, identity, Offline } from "./client";
import { useCloud } from "./cloud";
import { initial, read, same, type Copy } from "./sync";

const StationContext = createContext<
  | (Actions & {
      now: number;
      timedOut: boolean;
      signed: boolean;
      sessionEnded: boolean;
      signInRequest: number;
      sync: string;
      retry: () => void;
    })
  | null
>(null);
// Only Account can render without mounting a study store, when the first
// session check fails. Never load a guest save as the expired account.
export function useAccountStation() {
  return useContext(StationContext);
}
export function useStation() {
  const value = useAccountStation();
  if (!value) throw Error("Study station unavailable");
  return value;
}
const navigation = [
  ["Dashboard", LayoutDashboard],
  ["Course", BookOpen],
  ["Practice", Layers],
  ["Exam", ClipboardCheck],
  ["Radio Lab", AudioLines],
  ["Cram sheet", NotebookText],
  ["Resources", LibraryBig],
  ["Settings", Settings2],
] as const;

const unavailable =
  "Browser storage unavailable or full. Changes are in memory only. Export a backup before leaving.";
const conflict =
  "Saved progress changed elsewhere. Autosave paused to protect both copies. Export before reloading.";
export default function Station({
  children,
  signed,
  support,
}: {
  children: ReactNode;
  signed: boolean;
  support: boolean;
}) {
  const [scope, setScope] = useState("");
  const path = usePathname();
  const [problem, fail] = useState<"expired" | "unavailable" | null>(null);
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (e.key === identity) {
        if (document.querySelector("[data-unsaved=true]")) {
          window.dispatchEvent(new Event("identity-locked"));
          return;
        }
        location.reload();
      }
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted && signed) location.reload();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", restore);
    let gone = false;
    if (signed)
      call("session")
        .then(({ scope }) => {
          if (!gone && /^[0-9a-f]{64}$/.test(scope)) setScope(scope);
        })
        .catch((e) => {
          if (!gone)
            fail(
              e instanceof Offline && e.status === 401
                ? "expired"
                : "unavailable",
            );
        });
    return () => {
      gone = true;
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", restore);
    };
  }, [signed]);
  if (signed && !scope && problem === "expired" && path === "/account")
    return <main className="narrow">{children}</main>;
  if (signed && !scope)
    return (
      <main className="narrow">
        <h1>Ham Radio Study Buddy</h1>
        <p role="status">
          {problem === "expired"
            ? "Session ended. Sign in with the same account to resume syncing."
            : problem
              ? "Could not connect. Your last local save is still on this device."
              : "Checking your study account…"}
        </p>
        {problem === "expired" && (
          <RouteLink href="/account" className="primary">
            Sign in again
          </RouteLink>
        )}
        {problem && (
          <div className="actions">
            <button onClick={() => location.reload()}>Retry</button>
            <button
              onClick={() =>
                call("logout")
                  .then(changeAccount)
                  .catch(() => fail("unavailable"))
              }
            >
              Return to guest mode
            </button>
          </div>
        )}
      </main>
    );
  return (
    <Console scope={scope} support={support}>
      {children}
    </Console>
  );
}
function Console({
  children,
  scope,
  support,
}: {
  children: ReactNode;
  scope: string;
  support: boolean;
}) {
  const key = scope ? guest + "." + scope : guest;
  const queue = useRef<Copy | null>(null);
  const [locked, lock] = useState(false);
  useEffect(() => {
    const freeze = () => lock(true);
    window.addEventListener("identity-locked", freeze);
    return () => window.removeEventListener("identity-locked", freeze);
  }, []);

  const path = usePathname();
  const router = useRouter();
  const { route, cold, local, Page, context, startupFailed, retryPages } =
    useDownload();
  const navigate = useRef(route);
  useLayoutEffect(() => {
    navigate.current = route;
  }, [route]);
  const previousPath = useRef(path);
  const positions = useRef(new Map<string, number>());
  const returning = useRef(false);
  const timerOwner = useRef<"lock" | "fallback" | null>(null);
  const passive = useRef(false);
  const [autoGraded, announce] = useState(false);
  const [summary, complete] = useState<Summary | null>(null);
  const [pending, prompt] = useState<{
    title: string;
    action: string;
    run: () => void;
  } | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const ask: Actions["ask"] = (title, action, run) => {
    prompt({ title, action, run });
    modal.current?.showModal();
  };
  const [snapshot, set] = useState<State | null>(null),
    [warning, warn] = useState(""),
    [menu, show] = useState(false),
    [now, tick] = useState(0);
  const current = useRef<State | null>(null),
    previous = useRef<string | null>(null),
    blocked = useRef<"conflict" | "damaged" | null>(null);
  const stale = useCallback(() => {
    blocked.current = "conflict";
    warn(conflict);
  }, []);
  const latest = useCallback(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw === previous.current) return current.current;
      stale();
      if (!raw) return null;
      if (scope) return read(raw).state;
      const result = schema.safeParse(JSON.parse(raw));
      return result.success ? result.data : null;
    } catch {
      return null;
    }
  }, [key, scope, stale]);
  const apply = useCallback(
    (raw: string, next: Copy) => {
      if (
        blocked.current ||
        previous.current !== raw ||
        localStorage.getItem(key) !== raw
      )
        return false;
      const text = JSON.stringify(next);
      localStorage.setItem(key, text);
      previous.current = text;
      const changed = !same(queue.current?.state, next.state);
      queue.current = next;
      if (changed) {
        const update = project(next.state, previousPath.current);
        current.current = update;
        set(update);
        tick(Date.now());
        complete(null);
        modal.current?.close();
        prompt(null);
      }
      return true;
    },
    [key],
  );
  const [signInRequest, requestSignIn] = useState(0);
  const {
    sessionEnded,
    status,
    retry,
    resolve,
    conflict: collision,
  } = useCloud(scope, key, apply, stale, !!snapshot && !warning && !locked);

  const write = useCallback(
    (next: State, replace = false) => {
      // Compare the exact snapshot again at commit, including after confirmation.
      // No destructive operation may advance the baseline of an outdated tab.
      if (!replace) {
        current.current = next;
        set(next);
        if (blocked.current) return false;
      }
      try {
        const copy = scope
          ? {
              ...(queue.current ?? initial()),
              state: next,
              ...(replace ? { replace: true, intent: undefined } : {}),
            }
          : null;
        const text = JSON.stringify(copy ?? next);
        if (localStorage.getItem(key) !== previous.current) {
          stale();
          return false;
        }
        localStorage.setItem(key, text);
        previous.current = text;
        if (copy) {
          queue.current = copy;
          retry();
        }
        blocked.current = null;
        warn("");
        if (replace) {
          current.current = next;
          set(next);
        }
        return true;
      } catch {
        warn(unavailable);
        return false;
      }
    },
    [stale, key, scope, retry],
  );
  const focusResults = useCallback(() => {
    announce(true);
    modal.current?.close();
    prompt(null);
    complete(null);
    show(false);
    if (previousPath.current === paths.Results)
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        document.querySelector<HTMLElement>("main h1")?.focus();
      });
    else if (!navigate.current(paths.Results, true))
      router.replace(paths.Results, { scroll: false });
  }, [router]);
  const clock = useCallback(() => {
    const state = current.current;
    const draft = state?.draft;
    if (!draft || !expired(draft)) return;
    if (
      (timerOwner.current === "lock" ||
        (timerOwner.current === "fallback" && !passive.current)) &&
      blocked.current !== "conflict"
    ) {
      write(finish(state));
      focusResults();
    } else {
      // A passive fallback tab may show the deadline, never submit on behalf of another tab.
      const time = Date.now();
      tick((last) => (expired(draft, last) ? last : time));
    }
  }, [write, focusResults]);
  useLayoutEffect(() => {
    const startPath = previousPath.current;
    function init() {
      let state = fresh();
      try {
        const raw = localStorage.getItem(key);
        previous.current = raw;
        if (raw !== null) {
          try {
            if (scope) {
              queue.current = read(raw);
              state = queue.current.state;
            } else state = schema.parse(JSON.parse(raw));
          } catch {
            blocked.current = "damaged";
            warn(
              "Saved data is damaged or incompatible. The original is untouched. Autosave paused. Export this session or restore a valid web backup in Settings.",
            );
          }
        } else {
          state = project(state, startPath);
          write(state);
        }
      } catch {
        warn(unavailable);
      }
      // A direct URL always owns the visible view, even on a restored v1 save.
      passive.current = !!state.draft && startPath !== paths.Exam;
      state = project(state, startPath);
      if (state.page === "Radio Lab") {
        try {
          const origin = sessionStorage.getItem(key + startPath);
          if (origin && groups.includes(origin))
            state = { ...state, lesson: origin, labOrigin: "Lesson" };
          else if (origin === "Dashboard")
            state = { ...state, labOrigin: "Dashboard" };
        } catch {
          /* Continue with the validated v1 origin. */
        }
      }
      current.current = state;
      set(state);
      tick(Date.now());
      clock();
    }
    init();
    const restored = current.current;
    const frame = requestAnimationFrame(() => {
      if (restored?.page !== "Lesson" || current.current !== restored) return;
      let offset = restored.offset;
      try {
        const saved = sessionStorage.getItem(key + startPath);
        if (
          saved !== null &&
          performance
            .getEntriesByType("navigation")
            .some((e) => (e as PerformanceNavigationTiming).type === "reload")
        )
          offset = Number(saved);
      } catch {
        /* The v1 offset remains usable when session storage is blocked. */
      }
      if (offset) window.scrollTo(0, offset);
    });
    function position() {
      const state = current.current;
      const offset = Math.max(0, Math.round(window.scrollY));
      if (state?.page === "Radio Lab") {
        try {
          sessionStorage.setItem(
            key + previousPath.current,
            state.labOrigin === "Lesson"
              ? state.lesson
              : (state.labOrigin ?? ""),
          );
        } catch {
          /* Session storage is optional. */
        }
      }
      if (state?.page === "Lesson") {
        try {
          sessionStorage.setItem(key + previousPath.current, String(offset));
        } catch {
          /* A passive tab must never overwrite the shared draft for a scroll position. */
        }
      }
    }
    function external(event: StorageEvent) {
      if (event.key === null || event.key === key) latest();
    }
    function remember() {
      positions.current.set(previousPath.current, window.scrollY);
    }
    function pop() {
      returning.current = true;
    }
    function wake() {
      clock();
      tick(Date.now());
    }
    window.addEventListener("scroll", remember);
    window.addEventListener("popstate", pop);
    window.addEventListener("storage", external);
    window.addEventListener("pagehide", position);
    window.addEventListener("pageshow", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("scroll", remember);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("storage", external);
      cancelAnimationFrame(frame);
      window.removeEventListener("pagehide", position);

      window.removeEventListener("pageshow", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [latest, write, clock, key, scope]);
  useLayoutEffect(() => {
    if (path === previousPath.current) return;
    previousPath.current = path;
    if (path === paths.Exam) passive.current = false;
    const state = current.current!;
    const next = project(state, path);
    if (next.page === "Radio Lab" && state.page !== "Radio Lab")
      next.labOrigin =
        state.page === "Lesson" || state.page === "Dashboard"
          ? state.page
          : null;
    const y = returning.current ? (positions.current.get(path) ?? 0) : 0;
    returning.current = false;
    next.offset = next.page === "Lesson" ? Math.round(Math.max(0, y)) : 0;

    if (
      state.page !== next.page ||
      state.lesson !== next.lesson ||
      state.lab !== next.lab ||
      state.offset !== next.offset
    ) {
      // Viewing a route cannot invalidate another tab's autosave baseline.
      current.current = next;
      set(next);
    }
    tick(Date.now());
    show(false);
    modal.current?.close();
    prompt(null);
    clock();
    window.scrollTo(0, y);
    document
      .querySelector<HTMLElement>(path === paths.Results ? "main h1" : "main")
      ?.focus({ preventScroll: true });
  }, [path, clock]);
  const end = snapshot?.draft?.end;

  // A tab waiting for the lock (or protecting a stale copy) must also
  // replace its Resume links when the deadline passes. Only the owner grades.
  useEffect(() => {
    if (!end) return;
    const delay = end - Date.now();
    if (delay > 3600000) return; // clock rollback is handled immediately on wake
    const deadline = setTimeout(clock, Math.max(0, delay) + 10);
    return () => clearTimeout(deadline);
  }, [end, clock]);

  useEffect(() => {
    if (!end) return;
    // One tab owns automatic submission. A read-only tab can take over
    // after the owner closes, provided its saved snapshot is still current.
    if (warning === conflict) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setInterval>;
    const monitor = (owner: "lock" | "fallback") => {
      if (controller.signal.aborted) return;
      timerOwner.current = owner;
      clock();
      timer = setInterval(clock, 1000);
      return new Promise<void>((release) =>
        controller.signal.addEventListener("abort", () => release(), {
          once: true,
        }),
      );
    };
    if (navigator.locks)
      void navigator.locks
        .request(key + "-deadline", { signal: controller.signal }, () =>
          monitor("lock"),
        )
        .catch(() => {
          if (!controller.signal.aborted) monitor("fallback");
        });
    else monitor("fallback");
    return () => {
      controller.abort();
      clearInterval(timer);
      timerOwner.current = null;
    };
  }, [end, clock, warning, key]);
  useEffect(() => {
    if (!scope || !path.startsWith(paths.Lesson)) return;
    let timer: ReturnType<typeof setTimeout>;
    const savePosition = () => {
      const state = current.current;
      if (
        state?.page === "Lesson" &&
        !state.draft &&
        !blocked.current &&
        previousPath.current === path
      )
        write({ ...state, offset: Math.max(0, Math.round(window.scrollY)) });
    };
    const scroll = () => {
      clearTimeout(timer);
      timer = setTimeout(savePosition, 500);
    };
    window.addEventListener("scroll", scroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", scroll);
    };
  }, [scope, path, write]);
  const projected = project(snapshot ?? fresh(), path);
  const s =
    snapshot &&
    snapshot.page === projected.page &&
    snapshot.lesson === projected.lesson &&
    snapshot.lab === projected.lab
      ? snapshot
      : projected;
  const nextDue = Math.min(
    ...Object.values(s.stats)
      .map((t) => t.due)
      .filter((d) => d > now),
  );
  useEffect(() => {
    if (!now || (s.page !== "Practice" && s.page !== "Dashboard")) return;
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(
      () => tick(Date.now()),
      Math.max(1, Math.min(+midnight, nextDue) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [nextDue, now, s.page]);
  const save: Actions["save"] = (delta, replace) => {
    passive.current = false;
    const old = current.current!;
    if ((replace && old !== s) || (s.draft && !old.draft)) return false;
    if (old.draft && expired(old.draft)) {
      write(finishAtDeadline(old, delta, replace));
      focusResults();
      return false;
    }
    const next = replace ? { ...fresh(), ...delta } : { ...old, ...delta };
    if (old.page !== next.page || next.draft?.end !== old.draft?.end)
      tick(Date.now());
    if (next.draft && expired(next.draft)) {
      const ok = write(finish(next), replace);
      if (ok || !replace) focusResults();
      return ok;
    }
    const ok = write(next, replace);

    if (replace && ok) {
      complete(null);
      positions.current.clear();
      try {
        for (const path of [...labs, ...groups.map((id) => paths.Lesson + id)])
          sessionStorage.removeItem(key + path);
      } catch {
        /* Storage can be disabled. */
      }
    }
    if (old.page === "Results" || next.page !== "Results") announce(false);
    return ok;
  };
  const go: Actions["go"] = (page, delta) => {
    save({ ...delta, page, offset: 0 });
    const next = current.current!;
    const target = destination(next.page, next);
    if (target !== path) {
      if (!route(target)) router.push(target, { scroll: false });
    } else {
      window.scrollTo(0, 0);
      document
        .querySelector<HTMLElement>("main")
        ?.focus({ preventScroll: true });
    }
  };
  const timedOut = !!s.draft && expired(s.draft, now);
  const a = {
    s,
    go,
    save,
    now,
    timedOut,
    latest,
    warning,
    ask,
    complete,
    summary,
    signed: !!scope,
    sessionEnded,
    signInRequest,
    sync: status,
    retry,
  };
  if (locked)
    return (
      <main data-unsaved="true">
        <h1>Account changed in another tab</h1>
        <p>
          Your unsaved copy is paused. Export it before reopening.{" "}
          {scope && "First sign back into the same account in another tab."}
        </p>
        <p role="status">{warning}</p>
        <button
          onClick={async () => {
            if (scope) {
              const verified = await call("session").catch(() => null);
              if (verified?.scope !== scope) {
                warn("Sign in to the original account to recover this copy.");
                return;
              }
            }
            const link = document.createElement("a");
            link.href = URL.createObjectURL(
              new Blob([JSON.stringify(current.current)], {
                type: "application/json",
              }),
            );
            link.download = "study-recovery.json";
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
          }}
        >
          Export this tab
        </button>
        <button onClick={() => location.reload()}>Reopen</button>
      </main>
    );
  function openSignIn() {
    show(false);
    requestSignIn((n) => n + 1);
  }
  const signInAction =
    path === "/account" ? (
      <button className="primary" onClick={openSignIn}>
        Sign in again
      </button>
    ) : (
      <RouteLink className="primary" onNavigate={openSignIn} href="/account">
        Sign in again
      </RouteLink>
    );
  const section =
    { Lesson: "Course", Results: "Exam", Study: "Practice" }[
      s.page as "Lesson" | "Results" | "Study"
    ] || s.page;
  return (
    <LocalRoute.Provider value={route}>
      <DownloadContext.Provider value={context}>
        <div
          data-ready={!!snapshot}
          data-unsaved={!!warning}
          className={s.large ? "large" : ""}
        >
          <a className="skip" href="#main">
            Skip to content
          </a>
          <header>
            <RouteLink
              className="brand"
              href="/"
              onNavigate={() => show(false)}
            >
              <RadioTower />
              <span>
                Ham Radio <b>Study Buddy</b>
              </span>
            </RouteLink>
            <button
              className="menu"
              aria-expanded={menu}
              onClick={() => show(!menu)}
            >
              {menu ? <X /> : <Menu />} Menu
            </button>
          </header>
          <nav
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                show(false);
                document.querySelector<HTMLButtonElement>(".menu")?.focus();
              }
            }}
            className={menu ? "open" : ""}
            aria-label="Main navigation"
          >
            {navigation.map(([label, Icon], i) => (
              <div key={label}>
                {(i === 0 || i === 4) && (
                  <small>{i ? "TOOLKIT" : "STUDY"}</small>
                )}
                <RouteLink
                  aria-current={
                    section === label && (label !== "Dashboard" || path === "/")
                      ? "page"
                      : undefined
                  }
                  href={paths[label]}
                  onNavigate={() => show(false)}
                >
                  <Icon />
                  {label === "Practice" ? (
                    <span>
                      Practice <small className="cardsLabel">Flashcards</small>
                    </span>
                  ) : (
                    label
                  )}
                  {label === "Exam" && s.draft && (
                    <>
                      <span className="dot" aria-hidden="true" />
                      <span className="sr-only">
                        {timedOut ? " (expired)" : " (in progress)"}
                      </span>
                    </>
                  )}
                </RouteLink>
              </div>
            ))}
            <div>
              <RouteLink
                href="/account"
                onNavigate={() => show(false)}
                aria-current={path === "/account" ? "page" : undefined}
              >
                <UserRound />
                Account
              </RouteLink>
            </div>
            {sessionEnded ? (
              <div className="status reconnect">
                <span>Session ended</span>
                {signInAction}
              </div>
            ) : (
              <div className="status" role="status">
                <span className="dot" />
                {warning ? "Check storage" : scope ? status : "Local autosave"}
              </div>
            )}
          </nav>
          <main tabIndex={-1} id="main">
            {(!context.connected ||
              cold ||
              local ||
              (context.info.installed &&
                context.info.version !== context.info.installed)) && (
              <div className="feedback" role="status">
                {!context.connected
                  ? "Offline"
                  : cold || local
                    ? "Study in this tab"
                    : "Online"}{" "}
                ·{" "}
                {cold
                  ? "Downloaded guest session. Account progress stays separate."
                  : scope
                    ? status === "Sync failed · retry"
                      ? "Account · Sync failed. Keep this tab open for automatic retry."
                      : "Account · " + status
                    : context.info.installed
                      ? "Downloaded course · guest"
                      : "Guest · download materials in Settings before going offline."}
                {context.info.installed &&
                  context.info.version !== context.info.installed &&
                  " Update available in Settings."}
                {context.connected && (cold || Page) && (
                  <button
                    disabled={!!warning || (!!scope && status !== "Saved")}
                    onClick={() => location.reload()}
                  >
                    Return to online site
                  </button>
                )}
              </div>
            )}
            {warning && (
              <p role="alert" className="warning">
                {warning}
              </p>
            )}
            {sessionEnded && (
              <div className="warning reconnect">
                <span role="status">
                  Session ended. Sign in with the same account to resume
                  syncing.
                </span>
                {signInAction}
              </div>
            )}
            {scope &&
              !sessionEnded &&
              status !== "Saved" &&
              status !== "Syncing…" &&
              !collision && (
                <p className="warning" role="status">
                  {status} <button onClick={retry}>Retry sync</button>{" "}
                  <RouteLink href="/account">Open account</RouteLink>
                </p>
              )}
            {collision && (
              <section className="panel plan" aria-label="Sync conflict">
                <h2>Choose which progress to keep</h2>
                <p>
                  Both copies changed. Export a backup in Settings before
                  replacing either copy. The exam in progress stays on this
                  device.
                </p>
                <div className="actions">
                  <button
                    onClick={() =>
                      ask(
                        "Replace account progress with this device?",
                        "Replace account",
                        () => resolve(true),
                      )
                    }
                  >
                    Keep this device
                  </button>
                  <button
                    onClick={() =>
                      ask(
                        "Replace device progress with the account copy?",
                        "Replace device",
                        () => resolve(false),
                      )
                    }
                  >
                    Keep account copy
                  </button>
                </div>
              </section>
            )}
            {s.draft && s.page !== "Exam" && (
              <RouteLink className="warning" href="/exam">
                {timedOut ? (
                  "View expired exam"
                ) : (
                  <>
                    Resume exam ·{" "}
                    {s.draft.end ? (
                      <>
                        <Countdown draft={s.draft} /> left
                      </>
                    ) : (
                      "untimed"
                    )}
                  </>
                )}
              </RouteLink>
            )}
            {(!!s.archivedExams?.length || !!s.archivedSessions?.length) && (
              <details className="panel plan">
                <summary>Archived sessions · saved ungraded</summary>
                <p>
                  A question was withdrawn or this draft was graded elsewhere.
                  Start a new set or exam. Your previous answers and completed
                  scores are preserved in backups.
                </p>
                {s.archivedExams?.map((d, i) => (
                  <p key={i}>
                    Exam · {new Date(d.start).toLocaleString()} ·{" "}
                    {Object.keys(d.answers).length} answered ·{" "}
                    {d.ids
                      .map((id) => id + " " + (d.answers[id] ?? "—"))
                      .join(", ")}
                  </p>
                ))}
                {s.archivedSessions?.map((d, i) => (
                  <p key={i}>
                    {d.mode} · item {d.pos + 1} of {d.ids.length} · {d.right}{" "}
                    correct · {d.ids.join(", ")}
                  </p>
                ))}
              </details>
            )}
            {autoGraded && s.page === "Results" && (
              <p role="status">
                Timed exam closed automatically. Only exam answers recorded
                before the deadline count.
              </p>
            )}
            <StationContext.Provider value={a}>
              {local && !cold && !Page && <h1 tabIndex={-1}>Study session</h1>}
              {startupFailed && (
                <section className="panel plan">
                  <p role="alert">
                    Study pages couldn’t load. Keep this tab open and retry
                    after reconnecting. Any exam timer keeps running.
                  </p>
                  <button onClick={retryPages}>Retry study pages</button>
                </section>
              )}
              {Page ? (
                <Page path={path} />
              ) : local && !cold ? (
                !startupFailed && <p role="status">Opening study pages…</p>
              ) : (
                children
              )}
            </StationContext.Provider>
            <dialog
              className="confirm"
              ref={modal}
              aria-labelledby="decision"
              onClose={() => prompt(null)}
            >
              <h2 id="decision">{pending?.title}</h2>
              {warning && <p role="alert">{warning}</p>}
              <div className="actions">
                <button onClick={() => modal.current?.close()}>Cancel</button>
                <button
                  className="danger"
                  onClick={() => {
                    modal.current?.close();
                    pending?.run();
                  }}
                >
                  {pending?.action}
                </button>
              </div>
            </dialog>
          </main>
          <footer>
            <div className="actions">
              {["Privacy", "Terms", "Contact", "Deletion"].map((t) => (
                <RouteLink
                  key={t}
                  href={"/" + t.toLowerCase()}
                  className="link"
                >
                  {t}
                </RouteLink>
              ))}
            </div>
            <External items={links.slice(0, 1)} />
            {support && (
              <section className="support" aria-labelledby="support-title">
                <div>
                  <h2 id="support-title">Optional support</h2>
                  <p>
                    All lessons, labs and exams are free. Tips help cover
                    hosting.
                  </p>
                </div>
                <External items={links.slice(1)} />
              </section>
            )}
            <small>
              Free independent study guide · Guest progress stays in this
              browser · External links open in new tabs
            </small>
          </footer>
        </div>
      </DownloadContext.Provider>
    </LocalRoute.Provider>
  );
}
