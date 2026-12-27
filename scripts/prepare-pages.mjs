import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

// Astro copies the development search index from public/. Publish only the
// current Pagefind run, even when a post was removed or returned to draft.
await rm(join(dist, "pagefind"), { recursive: true, force: true });

for (const file of await readdir(dist, { recursive: true })) {
  const path = join(dist, file);
  if (file.endsWith(".DS_Store")) await rm(path);
  if (!file.endsWith(".html")) continue;

  const html = await readFile(path, "utf8");
  // Astro generates the module tags. Cloudflare requires the opt-out before
  // src to preserve execution order, including during client navigation.
  const output = html.replaceAll(
    '<script type="module" src=',
    '<script type="module" data-cfasync="false" src='
  );
  for (const [tag] of output.matchAll(/<script\b[^>]*>/gi)) {
    if (tag.includes('type="application/ld+json"')) continue;
    if (!tag.includes('data-cfasync="false" src="/_astro/')) {
      throw new Error(
        `Unexpected script in ${file}. Use a bundled, local script.`
      );
    }
  }
  if (output !== html) await writeFile(path, output);
}
