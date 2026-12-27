(function () {
  const stored = localStorage.getItem("theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = stored ?? (prefersDark ? "dark" : "light");
  const root = document.firstElementChild;
  root?.setAttribute("data-theme", theme);
  root?.classList.toggle("dark", theme === "dark");
  // Expose value so theme.ts can skip re-detection.
  window.__theme = { value: theme };
})();
