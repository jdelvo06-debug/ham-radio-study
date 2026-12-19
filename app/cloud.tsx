"use client";
import { useCallback, useEffect, useState, useRef } from "react";
import { call, Offline } from "./client";
import { schema } from "./model";
import {
  cloud,
  initial,
  local,
  read,
  reconcileCopy,
  same,
  type Copy,
  type Remote,
} from "./sync";

export function useCloud(
  scope: string,
  key: string,
  apply: (raw: string, next: Copy) => boolean,
  stale: () => void,
  ready: boolean,
) {
  // A revoked session needs a new sign-in. Local writes must not hide that
  // action or restart requests with the same rejected session.
  const [sessionEnded, endSession] = useState(false);
  const [status, report] = useState("Syncing…");
  const [conflict, choose] = useState<{ raw: string; remote: Remote } | null>(
    null,
  );
  const [attempt, wake] = useState(0);
  const busy = useRef(false);
  const retry = useCallback(() => {
    report(navigator.onLine ? "Syncing…" : "Offline · queued");
    choose(null);
    wake((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!scope || !ready || conflict || sessionEnded) return;
    let disposed = false;
    async function check() {
      if (disposed || busy.current) return;
      busy.current = true;
      try {
        if (!navigator.onLine) {
          report("Offline · queued");
          return;
        }
        let raw = localStorage.getItem(key);
        if (!raw) return;
        let copy = read(raw);
        if (!same(cloud(copy.state), copy.base) || copy.replace)
          report("Syncing…");
        const result = await call("pull", { scope });
        if (disposed || raw !== localStorage.getItem(key)) return;
        const remote: Remote = {
          data: result.revision
            ? cloud(schema.parse(result.data))
            : initial().base,
          revision: result.revision,
        };
        const data = reconcileCopy(copy, remote);
        if (!data) {
          choose({ raw, remote });
          report("Choose a copy");
          return;
        }
        const commit = (next: Copy) => {
          if (!raw || !apply(raw, next)) throw new Offline(412);
          copy = next;
          raw = JSON.stringify(next);
        };
        let revision = remote.revision;
        if (!same(data, remote.data)) {
          // Keep the exact in-flight intent even if the connection drops after commit.
          commit({
            ...copy,
            state: local(data, copy.state),
            base: remote.data,
            revision,
            intent: data,
          });
          const response = await call("push", {
            scope,
            expected: revision,
            snapshot: data,
          });
          if (disposed || raw !== localStorage.getItem(key)) return;
          revision = response.revision;
        }
        if (
          revision !== copy.revision ||
          copy.replace ||
          copy.intent ||
          !same(data, copy.base)
        )
          commit({ state: local(data, copy.state), revision, base: data });
        report("Saved");
      } catch (error) {
        if (disposed) return;
        const code = error instanceof Offline ? error.status : 0;
        if (code === 401) {
          endSession(true);
          return;
        }
        if (code === 412) {
          stale();
          return;
        }
        report(navigator.onLine ? "Sync failed · retry" : "Offline · queued");
      } finally {
        busy.current = false;
        if (disposed) wake((n) => n + 1);
      }
    }
    const soon = setTimeout(check, 250);
    const timer = setInterval(check, 15000);
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    window.addEventListener("focus", check);
    return () => {
      disposed = true;
      clearTimeout(soon);
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, [scope, key, ready, conflict, sessionEnded, attempt, apply, stale]);
  function resolve(mine: boolean) {
    if (!conflict) return;
    const { raw, remote } = conflict;
    if (localStorage.getItem(key) !== raw) {
      retry();
      return;
    }
    const copy = read(raw);
    if (
      !apply(raw, {
        state: mine ? copy.state : local(remote.data, copy.state),
        base: remote.data,
        revision: remote.revision,
        replace: mine,
      })
    )
      stale();
    choose(null);
    retry();
  }
  return { status, sessionEnded, retry, resolve, conflict };
}
