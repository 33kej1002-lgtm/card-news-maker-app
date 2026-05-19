import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");
const indexHtml = await readFile(join(dist, "index.html"), "utf8");

const cssMatch = indexHtml.match(/<link rel="stylesheet" crossorigin href="(.+?\.css)">/);
const jsMatch = indexHtml.match(/<script type="module" crossorigin src="(.+?\.js)"><\/script>/);

if (!cssMatch || !jsMatch) {
  throw new Error("Could not find built CSS and JS assets.");
}

const css = await readFile(join(dist, cssMatch[1]), "utf8");
const js = (await readFile(join(dist, jsMatch[1]), "utf8"))
  .replace(/<\/script/gi, "<\\/script")
  .replace(/<!--/g, "<\\!--");

const singleHtml = indexHtml
  .replace(cssMatch[0], () => `<style>\n${css}\n</style>`)
  .replace(jsMatch[0], () => `<script type="module">\n${js}\n</script>`);

await writeFile(join(root, "card-news-app.html"), singleHtml, "utf8");
