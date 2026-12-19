export const ready = (p) => p.waitForSelector('[data-ready="true"] main h1');
export async function click(p, name) {
  const options = { name, exact: typeof name === "string" };
  const control = p
    .getByRole("button", options)
    .or(p.getByRole("link", options))
    .first();
  await follow(p, control);
  if (name === "Start exam") await p.locator(".prompt").waitFor();
}
export async function follow(p, control) {
  const href = await control.getAttribute("href");
  await control.click();
  if (href?.startsWith("/")) await p.waitForURL((u) => u.pathname === href);
}
