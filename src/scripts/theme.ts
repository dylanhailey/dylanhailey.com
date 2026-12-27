const THEME_KEY = "theme";
const LIGHT = "light";
const DARK = "dark";
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

// Reuse the theme set before the first paint.
let themeValue =
  document.documentElement.dataset.theme ??
  (systemTheme.matches ? DARK : LIGHT);

function reflect(): void {
  const root = document.documentElement;
  root.dataset.theme = themeValue;
  root.classList.toggle("dark", themeValue === DARK);
  const button = document.querySelector<HTMLButtonElement>("#theme-btn");
  if (button) {
    const label =
      themeValue === DARK
        ? button.dataset.labelLight
        : button.dataset.labelDark;
    if (label) {
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  }

  // Fill <meta name="theme-color"> with the computed background colour so
  // Android's browser chrome matches the page background.
  const bg = window.getComputedStyle(document.body).backgroundColor;
  document
    .querySelector("meta[name='theme-color']")
    ?.setAttribute("content", bg);
}

function setup(): void {
  reflect();
  document.querySelector("#theme-btn")?.addEventListener("click", () => {
    themeValue = themeValue === LIGHT ? DARK : LIGHT;
    localStorage.setItem(THEME_KEY, themeValue);
    reflect();
  });
}

setup();

// Re-run after View Transitions navigation.
document.addEventListener("astro:after-swap", setup);

// Carry the theme-color value across View Transitions to prevent the
// Android navigation bar from flashing during page transitions.
document.addEventListener("astro:before-swap", event => {
  const color = document
    .querySelector("meta[name='theme-color']")
    ?.getAttribute("content");
  if (color) {
    (event as { newDocument: Document }).newDocument
      .querySelector("meta[name='theme-color']")
      ?.setAttribute("content", color);
  }
});

// Follow the OS until the visitor explicitly chooses a theme.
systemTheme.addEventListener("change", ({ matches }) => {
  if (localStorage.getItem(THEME_KEY)) return;
  themeValue = matches ? DARK : LIGHT;
  reflect();
});
