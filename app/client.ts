export class Offline extends Error {
  constructor(public status: number) {
    super("Station unavailable");
  }
}
export async function call(action: string, fields: object = {}) {
  const run = async () => {
    const response = await fetch("/api/account", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(action === "recovery" ? { "x-study-recovery": "1" } : {}),
      },
      body: JSON.stringify({
        action: action === "recovery" ? "session" : action,
        ...fields,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Offline(response.status);
    return response.json();
  };
  return navigator.locks
    ? navigator.locks.request("study-account-session", run)
    : run();
}
export const identity = "study-buddy.identity";
export function changeAccount(result?: { revoked?: boolean }) {
  if (result?.revoked === false) {
    try {
      sessionStorage.setItem("study-local-signout", "1");
    } catch {}
  }
  try {
    localStorage.setItem(identity, crypto.randomUUID());
  } catch {}
  location.replace("/account");
}
