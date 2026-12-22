// main.ts: hands Turbo Tiki Grand Prix to the grader. Copies game/ and
// screenshots/ into the output directory and writes dossier.json with the
// kit's buildDossier, byte for byte as the gate rebuilds it.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// Fail loudly before copying anything if the entry is incomplete, so a
// broken hand-in never looks like a successful one.
if (!existsSync(join(repoRoot, "game", "index.html")))
  throw new Error("game/index.html is missing, nothing to hand in");
const shots = readdirSync(join(repoRoot, "screenshots"))
  .filter((name) => /\.(jpe?g|png)$/i.test(name));
if (shots.length < 3 || shots.length > 4)
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);

mkdirSync(outputDir, { recursive: true });
for (const part of ["game", "screenshots"]) {
  rmSync(join(outputDir, part), { recursive: true, force: true });
  cpSync(join(repoRoot, part), join(outputDir, part), { recursive: true });
}

const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`Turbo Tiki Grand Prix handed in: game, screenshots and dossier.json (${dossier.length} bytes) in ${outputDir}`);
