// Light/dark theme. Loaded as a blocking script in <head> so the saved
// theme applies before first paint (an inline script would break the CSP).
(function () {
  var KEY = "ams-theme";
  var root = document.documentElement;
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(theme) {
    if (theme === "light") root.dataset.theme = "light";
    else delete root.dataset.theme;
    var btn = document.getElementById("theme-toggle");
    if (!btn) return;
    var light = theme === "light";
    btn.setAttribute("aria-pressed", String(light));
    btn.querySelector(".theme-toggle-label").textContent = light ? "Dark mode" : "Light mode";
    btn.title = light ? "Switch to dark mode" : "Switch to light mode";
  }
  apply(saved());
  document.addEventListener("DOMContentLoaded", function () {
    apply(saved());
    document.getElementById("theme-toggle").addEventListener("click", function () {
      var next = root.dataset.theme === "light" ? "dark" : "light";
      try { localStorage.setItem(KEY, next); } catch (e) {}
      apply(next);
      window.dispatchEvent(new Event("resize")); // redraw the graph canvas
    });
  });
})();
