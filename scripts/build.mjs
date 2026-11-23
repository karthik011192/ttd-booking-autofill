// Builds dist/<name>-<version>.zip with only the files the extension needs.
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json")));
const files = fs.readdirSync(root).filter((f) => /\.(js|html|png)$/.test(f) || f === "manifest.json");
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", `ttd-booking-autofill-${manifest.version}.zip`);
fs.rmSync(out, { force: true });
execFileSync("zip", ["-X", "-q", out, ...files], { cwd: root });
console.log(`Built ${path.relative(root, out)} (${files.length} files): ${files.join(", ")}`);
