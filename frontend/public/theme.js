(() => {
  try {
    const stored = localStorage.getItem("theme");
    const dark =
      stored === "dark" ||
      ((!stored || stored === "system") &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  } catch {
    // Keep the light theme when storage or matchMedia is unavailable.
  }
})();
