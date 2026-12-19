"use client";
import { useState, useEffect } from "react";
import { useStation } from "../station";
import { key } from "../storage";
import { fresh, schema } from "../model";
import { cloud, local, merge } from "../sync";
import { RouteLink } from "../route-link";
import { call, changeAccount, Offline } from "../client";
const labels = {
  login: "Sign in",
  signup: "Create account",
  verify: "Confirm email",
  recover: "Send reset code",
  reset: "Set new password",
  resend: "Resend confirmation",
  google: "Continue with Google",
  logout: "Sign out",
};
type Action = keyof typeof labels;
export default function Account() {
  const { signed, s, ask, save, sync, retry, warning, google } = useStation();
  const [mode, setMode] = useState<Action>("login");
  function show(next: Action) {
    setMode(next);
    say("");
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(".account h2")?.focus(),
    );
  }
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const [email, setEmail] = useState("");
  useEffect(() => {
    try {
      if (sessionStorage.getItem("study-local-signout")) {
        sessionStorage.removeItem("study-local-signout");
        queueMicrotask(() =>
          say("Signed out here. Server revocation could not be confirmed."),
        );
      }
    } catch {}
    if (location.hash === "#signed-in") {
      history.replaceState(history.state, "", "/account");
      changeAccount();
    } else if (location.hash === "#failed")
      queueMicrotask(() => say("Google sign-in did not finish. Try again."));
  }, []);
  async function submit(action: Action, data?: FormData) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const response = await call(action, {
        email,
        password: data?.get("password"),
        code: data?.get("code"),
      });
      if (action === "google") {
        location.assign(response.url);
        return;
      }
      if (action === "signup" || action === "recover" || action === "resend") {
        show(action === "recover" ? "reset" : "verify");
        say("Check your email. Enter the eight-digit code within 15 minutes.");
      } else changeAccount(response);
    } catch (error) {
      const status = error instanceof Offline ? error.status : 0;
      say(
        status === 429
          ? "Too many attempts. Please wait and try again."
          : status === 503 || !status
            ? "Account service unavailable. Retry when connected."
            : "Unable to continue. Check your invitation, email, password or code.",
      );
    } finally {
      wait(false);
    }
  }
  function importGuest() {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return say("No guest progress found on this device.");
      const guest = schema.parse(JSON.parse(raw));
      const combined = merge(cloud(fresh()), cloud(guest), cloud(s));
      if (!combined)
        return say(
          "Some answers or sessions overlap. Use Settings to export both copies separately before choosing a backup to restore.",
        );
      ask(
        "Combine guest progress with your account? Guest exam drafts stay separate.",
        "Import guest progress",
        () => {
          if (localStorage.getItem(key) !== raw)
            return say("Guest data changed. Try again.");
          say(
            save({ ...local(combined, s), page: s.page }, true)
              ? "Guest progress imported. Guest copy kept."
              : "Import paused. Check your saved copies.",
          );
        },
      );
    } catch {
      say(
        "Guest copy unavailable. Export a guest backup before making changes.",
      );
    }
  }
  const code = mode === "verify" || mode === "reset";
  return (
    <div className="narrow">
      <h1>Account</h1>
      {signed ? (
        <>
          <section className="panel plan">
            <h2>Study across devices</h2>
            <p role="status">{warning || sync}</p>
            <p>
              Lessons, answers, practice, cards, bookmarks and completed exams
              sync when connected. Unfinished exams and deadlines stay in this
              browser. Signing out keeps your device copy and any pending edits
              for your next sign-in.
            </p>
            <div className="actions">
              <button onClick={retry}>Sync now</button>
              <RouteLink href="/settings">Backups</RouteLink>
              <button disabled={busy} onClick={() => submit("logout")}>
                {sync.startsWith("Session ended")
                  ? "Return to sign in"
                  : "Sign out"}
              </button>
            </div>
          </section>
          <section className="panel plan">
            <h2>Guest progress</h2>
            <p>
              Combine compatible guest work from this browser once you’re
              synced. Export first if you need a separate copy.
            </p>
            <button
              disabled={!!warning || sync !== "Saved"}
              onClick={importGuest}
            >
              Import guest progress
            </button>
          </section>
        </>
      ) : (
        <section className="panel plan account">
          <h2 tabIndex={-1}>{labels[mode]}</h2>
          <p>
            Private preview · invited learners only. Guest study stays free and
            needs no account. Sign in on a personal device to sync your work.
          </p>
          <form
            method="post"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              form.reset();
              void submit(mode, data);
            }}
          >
            <label>
              Email
              <input
                autoComplete="username"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {code && (
              <label>
                Eight-digit email code
                <input
                  name="code"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                />
              </label>
            )}
            {mode !== "verify" && mode !== "recover" && (
              <label>
                {mode === "login"
                  ? "Password"
                  : "New password · 12 to 72 characters (maximum 72 bytes)"}
                <input
                  key={mode}
                  name="password"
                  type="password"
                  minLength={12}
                  maxLength={72}
                  required
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                />
              </label>
            )}
            <div className="actions">
              <button className="primary" disabled={busy}>
                {labels[mode]}
              </button>
              {mode === "login" && google && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submit("google")}
                >
                  Continue with Google
                </button>
              )}
            </div>
          </form>
          <div className="actions">
            {mode === "login" ? (
              <>
                <button onClick={() => show("signup")}>Create account</button>
                <button onClick={() => show("recover")}>
                  Forgot password?
                </button>
                <button onClick={() => show("verify")}>
                  I have a confirmation code
                </button>
                <button onClick={() => show("reset")}>
                  I have a reset code
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  show("login");
                  say("");
                }}
              >
                Back to sign in
              </button>
            )}
            {mode === "verify" && (
              <button
                disabled={busy || !email}
                onClick={() => submit("resend")}
              >
                Resend confirmation
              </button>
            )}
          </div>
        </section>
      )}
      <p role="status">{busy ? "Connecting…" : message}</p>
      <div className="actions">
        <RouteLink href="/">Dashboard</RouteLink>
        <RouteLink href="/deletion">Request deletion</RouteLink>
      </div>
    </div>
  );
}
