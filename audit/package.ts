import { buildSync } from "esbuild";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { publicSite } from "../app/site";
import { studyPaths } from "../app/paths";
const sha = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
const path = "public/study-pack";
async function bundle() {
  mkdirSync(path, { recursive: true });
  for (const size of [192, 512])
    await sharp("app/icon.svg", { density: 1100 })
      .resize(size)
      .png()
      .toFile(path + "/icon-" + size + ".png");
  buildSync({
    entryPoints: ["audit/cold.tsx"],
    outfile: path + "/app.js",
    bundle: true,
    jsx: "automatic",
    target: "es2022",
    minify: true,
    define: {
      SHOW_SUPPORT: JSON.stringify(!process.env.VERCEL || publicSite),
      "process.env.NODE_ENV": '"production"',
    },
    alias: {
      "next/navigation": resolve("audit/navigation.tsx"),
      "next/link": resolve("audit/navigation.tsx"),
      "next/image": resolve("audit/image.tsx"),
    },
  });
  const font = (name: string, weight: string, file: string) =>
    '@font-face{font-family:"' +
    name +
    '";font-weight:' +
    weight +
    ";src:url(data:font/woff2;base64," +
    readFileSync("node_modules/" + file).toString("base64") +
    ') format("woff2")}';
  writeFileSync(
    path + "/style.css",
    font(
      "Manrope Variable",
      "200 800",
      "@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
    ) +
      font(
        "IBM Plex Mono",
        "500",
        "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2",
      ) +
      readFileSync("app/style.css", "utf8"),
  );
  const assets = Object.fromEntries(
    [
      "/study-pack/app.js",
      "/study-pack/style.css",
      "/study-pack/icon-192.png",
      "/study-pack/icon-512.png",
      "/t1.jpg",
      "/t2.jpg",
      "/t3.jpg",
    ].map((url) => [url, sha(readFileSync("public" + url))]),
  );
  const source = readFileSync("audit/worker.js", "utf8");
  const version = sha(
    JSON.stringify(assets) + JSON.stringify(studyPaths) + source,
  ).slice(0, 16);
  writeFileSync(
    "public/study-sw.js",
    "const release=" +
      JSON.stringify({ version, assets, pages: studyPaths }) +
      ";\n" +
      source,
  );
  console.log("Public study download", version);
}
void bundle();
