import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "playwright-core";

const origin = "https://dylanhailey.com";
const live = process.argv.includes("--live");
const files = new Set(await readdir("dist", { recursive: true }));
const headers = await readFile("dist/_headers", "utf8");
const policy = headers.match(/Content-Security-Policy: (.+)/)[1];

// Use the real build and its script policy without a server or internet access.
async function serve(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== origin) return route.abort();
  if (live) return route.continue();

  const file =
    url.pathname.slice(1) + (url.pathname.endsWith("/") ? "index.html" : "");
  if (!files.has(file)) return route.fulfill({ status: 404 });
  const path = join("dist", file);
  if (!file.endsWith(".html")) return route.fulfill({ path });

  let body = await readFile(path, "utf8");
  if (request.resourceType() === "fetch") {
    // On a client transition Cloudflare's decoder has already run once.
    // Incoming links still point at its placeholder when Astro swaps pages.
    body = body.replaceAll(
      /href="mailto:[^"]+"/g,
      'href="/cdn-cgi/l/email-protection#test"'
    );
  }
  return route.fulfill({
    body,
    contentType: "text/html",
    headers: { "Content-Security-Policy": policy },
  });
}

for (const mobile of [false, true]) {
  test(
    mobile ? "Mobile Chrome" : "Desktop Chrome",
    { timeout: 90000 },
    async t => {
      const browser = await chromium.launch({
        channel: "chrome",
        chromiumSandbox: true,
      });
      t.after(() => browser.close());
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1280, height: 900 },
        isMobile: mobile,
        hasTouch: mobile,
        colorScheme: "light",
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("response", response => {
        if (response.status() >= 400) errors.push(response.url());
      });
      await page.route("**/*", serve);

      const theme = page.locator("#theme-btn");
      async function openMenu() {
        if (mobile && !(await page.locator("#menu-items").isVisible())) {
          await page.locator("#menu-btn").click();
        }
      }
      async function checkContact() {
        const links = page.locator("a[data-contact-email]");
        assert.ok((await links.count()) > 0);
        for (const link of await links.all()) {
          assert.equal(await link.getAttribute("href"), contact, page.url());
        }
      }
      async function visit(path) {
        await openMenu();
        await page
          .locator('header a[href="' + path + '"]')
          .first()
          .click();
        await page.waitForURL(origin + path);
        await page
          .locator('link[rel="canonical"][href="' + origin + path + '"]')
          .waitFor({ state: "attached" });
        await checkContact();
      }

      const home = await page.goto(origin + "/");
      assert.equal(home.status(), 200);
      assert.equal(home.headers()["content-security-policy"], policy);
      const contact = await page
        .locator("footer a[data-contact-email]")
        .getAttribute("href");
      assert.match(contact, /^mailto:[^?]+@/);
      await checkContact();
      const feed = await page
        .locator('link[type="application/rss+xml"]')
        .getAttribute("href");
      assert.equal(feed, origin + "/rss.xml");
      assert.equal(
        await page.locator('a[aria-label="RSS Feed"]').evaluate(a => a.href),
        feed
      );
      const hasPosts = await page.evaluate(async url => {
        const response = await fetch(url);
        const xml = new DOMParser().parseFromString(
          await response.text(),
          "application/xml"
        );
        if (!response.ok || !xml.querySelector("rss > channel")) {
          throw new Error("The advertised RSS feed is unavailable or invalid");
        }
        return Boolean(xml.querySelector("item"));
      }, feed);

      await page.emulateMedia({ colorScheme: "dark" });
      await page.locator('html[data-theme="dark"]').waitFor();
      await page.emulateMedia({ colorScheme: "light" });
      await page.locator('html[data-theme="light"]').waitFor();
      await openMenu();
      assert.equal(
        await theme.getAttribute("aria-label"),
        "Switch to dark mode"
      );
      await theme.click();
      await page.locator('html[data-theme="dark"]').waitFor();
      await page.emulateMedia({ colorScheme: "dark" });
      await visit("/posts/");
      if (!hasPosts) await page.getByText("No posts published yet.").waitFor();
      await page.emulateMedia({ colorScheme: "light" });
      await visit("/archives/");
      if (!hasPosts) await page.getByText("No posts published yet.").waitFor();
      await visit("/releases/");
      await visit("/search/");
      assert.equal(
        await theme.getAttribute("aria-label"),
        "Switch to light mode"
      );
      await page.reload();
      await page.locator('html[data-theme="dark"]').waitFor();

      const input = page.locator(".pagefind-ui__search-input");
      await input.fill("finance");
      const result = page
        .locator('.pagefind-ui__result-link[href*="/categories/finance/"]')
        .first();
      await result.waitFor();
      assert.equal(new URL(page.url()).searchParams.get("q"), "finance");
      await page.locator(".pagefind-ui__search-clear").click();
      await page.waitForFunction(() => !location.search);
      await page.goto(origin + "/search/?q=finance");
      await result.click();
      await page.waitForURL(origin + "/categories/finance/");
      await checkContact();
      // Real articles may mention these words. Only reject site chrome and utility pages.
      const unexpected = await page.evaluate(async () => {
        const { search } = await import("/pagefind/pagefind.js");
        const invalid = [];
        for (const term of ["404", "search", "skip"]) {
          const { results } = await search(term);
          for (const result of results.slice(0, 12)) {
            const { url, content } = await result.data();
            if (
              ["/404.html", "/404/", "/search/"].includes(url) ||
              content.startsWith("Skip to content")
            )
              invalid.push(url);
          }
        }
        return invalid;
      });
      assert.deepEqual(unexpected, []);
      await openMenu();
      await theme.click();
      await page.locator('html[data-theme="light"]').waitFor();
      await visit("/");
      assert.deepEqual(errors, []);
    }
  );
}
