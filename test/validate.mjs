import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fail = (message) => { console.error(`FAIL: ${message}`); process.exit(1); };

const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
if (manifest.manifest_version !== 3) fail("manifest_version must be 3");

const referenced = new Set([
  manifest.background.service_worker,
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
  ...manifest.content_scripts.flatMap((entry) => entry.js),
  ...manifest.web_accessible_resources.flatMap((entry) => entry.resources),
  "content.css", "popup.css", "popup.js", "preview.html",
  "assets/generated/spider-water-logo.png",
]);
for (const file of referenced) {
  if (!existsSync(join(root, file))) fail(`missing file: ${file}`);
}

for (const svg of ["assets/spider-peek.svg", "assets/spider-logo.svg", "assets/water-drop.svg"]) {
  const text = readFileSync(join(root, svg), "utf8");
  if (!text.includes("<svg") || !text.trimEnd().endsWith("</svg>")) fail(`${svg} is not a complete SVG`);
}
const peek = readFileSync(join(root, "assets/spider-peek.svg"), "utf8");
for (const hook of ["wave", "glass-arm", "eye", "strand"]) {
  if (!peek.includes(hook)) fail(`spider-peek.svg missing animation hook: ${hook}`);
}

console.log(`OK: manifest v3, ${referenced.size} referenced files present, SVGs complete.`);
