// release is pinned into this worker at build time. No request can add URLs.
const prefix = "study-buddy-public-";
const index = prefix + "index",
  pointer = "/study-pack/current";
const active = async () => {
  const meta = await caches.match(pointer, { cacheName: index });
  if (!meta) return;
  const pack = await meta.json();
  if (!(await caches.has(pack.name))) return;
  const cache = await caches.open(pack.name);
  const urls = new Set((await cache.keys()).map((req) => req.url));
  if (
    !Object.keys(pack.assets).every((path) =>
      urls.has(self.location.origin + path),
    )
  )
    return;
  return { pack, cache };
};
async function clearExcept(keep) {
  for (const name of await caches.keys())
    if (name.startsWith(prefix) && name !== keep && name !== index)
      await caches.delete(name);
}
async function download() {
  const name = prefix + release.version + "-" + crypto.randomUUID();
  const cache = await caches.open(name);
  try {
    for (const [url, digest] of Object.entries(release.assets)) {
      const response = await fetch(url, {
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(20000),
      });
      const mime = url.endsWith(".js")
        ? "javascript"
        : url.endsWith(".css")
          ? "text/css"
          : url.endsWith(".jpg")
            ? "image/jpeg"
            : "image/png";
      if (
        response.type !== "basic" ||
        response.status !== 200 ||
        response.redirected ||
        response.url !== self.location.origin + url ||
        !response.headers.get("Content-Type")?.includes(mime) ||
        /private|no-store/i.test(response.headers.get("Cache-Control") || "")
      )
        throw Error("Expected public asset");
      const bytes = await response.arrayBuffer();
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
      if (hash !== digest) throw Error("Asset mismatch");
      await cache.put(
        url,
        new Response(bytes, {
          headers: {
            "Content-Type": response.headers.get("Content-Type"),
            "X-Content-Type-Options": "nosniff",
          },
        }),
      );
    }
    await (
      await caches.open(index)
    ).put(pointer, Response.json({ ...release, name }));
  } catch (e) {
    await caches.delete(name);
    throw e;
  }
  await clearExcept(name);
}
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("message", (event) => {
  if (!event.ports[0] || event.origin !== self.location.origin) return;
  event.waitUntil(
    navigator.locks
      .request(prefix + "write", async () => {
        if (event.data === "download") await download();
        if (event.data === "remove") {
          await caches.delete(index);
          await clearExcept(null);
        }
        event.ports[0].postMessage({
          version: release.version,
          installed: (await active())?.pack.version,
        });
      })
      .catch(() => event.ports[0].postMessage({ error: true })),
  );
});
function shell() {
  return new Response(
    '<!doctype html><html lang="en" data-downloaded="true"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/study-pack/icon-192.png"><title>Offline · Ham Radio Study Buddy</title><link rel="stylesheet" href="/study-pack/style.css"><script src="/study-pack/app.js" defer></script></head><body><div id="study">Opening downloaded study materials…</div></body></html>',
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    },
  );
}
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url),
    path = url.pathname;
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    req.headers.has("RSC") ||
    req.headers.has("Authorization") ||
    req.headers.has("Range")
  )
    return;
  if (req.mode === "navigate" && release.pages.includes(path)) {
    event.respondWith(
      fetch(req).catch(async (e) => {
        const saved = await active();
        if (!saved?.pack.pages.includes(path)) throw e;
        return shell();
      }),
    );
  } else if (Object.hasOwn(release.assets, path)) {
    // A reconnect can reach the same server that just supplied a rejected
    // figure. Only an explicit download may replace the verified bytes.
    event.respondWith(
      navigator.locks.request(
        prefix + "write",
        { mode: "shared" },
        async () => {
          const meta = await caches.match(pointer, { cacheName: index });
          if (!meta) return fetch(req);
          const pack = await meta.json();
          if (!Object.hasOwn(pack.assets, path)) return Response.error();
          return (
            (await caches.match(path, { cacheName: pack.name })) ||
            Response.error()
          );
        },
      ),
    );
  }
});
