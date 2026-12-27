import { rm } from "node:fs/promises";
import * as esbuild from "esbuild";

const OUT = "assets/scripts";

await rm(OUT, { recursive: true, force: true });
await esbuild.build({
  bundle: true,
  chunkNames: "[name]-[hash]",
  entryPoints: ["site", "home", "post", "not-found"].map((name) => `src/scripts/${name}.ts`),
  format: "esm",
  minify: true,
  outdir: OUT,
  splitting: true,
  target: "es2022",
});
