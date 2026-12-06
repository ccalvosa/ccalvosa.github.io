// Marks the current page in the menu, points the language switch at the
// same page in the other language, and runs the publication topic filter.
(function () {
  var file = location.pathname.split("/").pop() || "index.html";

  document.querySelectorAll(".site-nav a:not(.lang-switch)").forEach(function (a) {
    if (a.getAttribute("href") === file) a.setAttribute("aria-current", "page");
  });

  var sw = document.querySelector(".lang-switch");
  if (sw) {
    var href = sw.getAttribute("href");
    sw.setAttribute("href", href.replace(/[^/]*$/, file));
  }

  // dark mode: Quarto keeps the choice; this button only asks it to switch
  var tsw = document.querySelector(".theme-switch");
  function syncTheme() {
    if (tsw) tsw.setAttribute("aria-pressed", String(document.body.classList.contains("quarto-dark")));
  }
  if (tsw) {
    tsw.addEventListener("click", function () {
      if (window.quartoToggleColorScheme) window.quartoToggleColorScheme();
      syncTheme();
    });
    syncTheme();
  }

  var filter = document.querySelector(".pub-filter");
  if (!filter) return;
  var buttons = filter.querySelectorAll("button");
  var pubs = document.querySelectorAll(".pub-articles .pub");
  var years = document.querySelectorAll(".pub-articles .pub-year");

  filter.addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (!btn) return;
    var topic = btn.dataset.topic;
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
    pubs.forEach(function (p) {
      p.hidden = topic !== "all" && p.dataset.topics.split(" ").indexOf(topic) === -1;
    });
    years.forEach(function (y) {
      y.hidden = !y.querySelector(".pub:not([hidden])");
    });
  });
})();
