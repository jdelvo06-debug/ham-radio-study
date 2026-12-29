import { chromium, firefox } from "playwright";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { click, ready } from "./navigation.mjs";
const base = process.env.PREVIEW || "http://127.0.0.1:3190";
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
for (const engine of [chromium, firefox]) {
  const proxy = createServer(async (req, res) => {
    if (
      req.method !== "GET" ||
      !req.url.startsWith("/") ||
      req.url.startsWith("//")
    )
      return res.writeHead(403).end();
    const response = await fetch(base + req.url, { redirect: "error" });
    const headers = {};
    for (const h of [
      "content-type",
      "content-security-policy",
      "cache-control",
      "x-content-type-options",
    ]) {
      if (response.headers.has(h)) headers[h] = response.headers.get(h);
    }
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + proxy.address().port;
  const c = await engine.launchPersistentContext(
    "",
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    c.setDefaultTimeout(9000);
    const p = c.pages()[0] || (await c.newPage());
    await p.goto(origin + "/settings");
    await ready(p);
    await click(p, "Download offline course");
    await p.getByText(/Saved on this device/).waitFor();
    if (engine === chromium) {
      const session = await c.newCDPSession(p);
      await session.send("Page.enable");
      const m = await session.send("Page.getAppManifest");
      assert.deepEqual(m.errors, []);
      const { installabilityErrors } = await session.send(
        "Page.getInstallabilityErrors",
      );
      assert.deepEqual(installabilityErrors, []);
      console.log("Chrome temporary profile manifest and installability PASS");
    }
    const fresh = await c.newPage();
    await p.close();
    proxy.closeAllConnections();
    await new Promise((resolve) => proxy.close(resolve));
    await assert.rejects(fetch(origin + "/"));
    await c.setOffline(true);
    await fresh.goto(origin + "/labs/swr");
    await fresh.getByText(/Downloaded guest session/).waitFor();
    await fresh.getByText("2.00 : 1").waitFor();
    await click(fresh, "Antenna aim");
    await fresh
      .getByRole("slider", { name: /Wire bearing/ })
      .press("ArrowRight");
    console.log(
      engine.name(),
      "server stopped, network cut, fresh tab, SWR and antenna controls PASS",
    );
  } finally {
    await c.close();
    proxy.closeAllConnections();
    proxy.close();
  }
}
