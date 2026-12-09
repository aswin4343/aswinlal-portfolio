/* Progressive enhancement only: every page works without this file. No tracking, no network calls. */
(function () {
  var doc = document, root = doc.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function onReady(fn) { if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", fn); else fn(); }

  onReady(function () {
    header(); menu(); reveal(); filters(); tabs(); copyButtons(); toc(); pointerGlow(); toTop();
  });

  /* Sticky header state + reading progress */
  function header() {
    var h = doc.querySelector("[data-header]"), bar = doc.querySelector("[data-progress]");
    if (!h) return;
    var ticking = false;
    function update() {
      var y = window.pageYOffset || root.scrollTop;
      h.classList.toggle("scrolled", y > 8);
      if (bar) {
        var max = root.scrollHeight - root.clientHeight;
        bar.style.transform = "scaleX(" + (max > 0 ? Math.min(y / max, 1) : 0) + ")";
      }
      ticking = false;
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* Mobile menu */
  function menu() {
    var h = doc.querySelector("[data-header]"), btn = doc.querySelector("[data-menu]");
    if (!h || !btn) return;
    function set(open) { h.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function () { set(!h.classList.contains("open")); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && h.classList.contains("open")) { set(false); btn.focus(); } });
    h.querySelectorAll(".nav a").forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
    window.addEventListener("resize", function () { if (window.innerWidth > 860) set(false); });
  }

  /* Scroll reveal */
  function reveal() {
    var items = doc.querySelectorAll(".reveal");
    if (!items.length) return;
    if (reduce || !("IntersectionObserver" in window)) { items.forEach(function (i) { i.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (i) { io.observe(i); });
  }

  /* Filter chips on the Work page */
  function filters() {
    var scope = doc.querySelector("[data-filter-scope]");
    if (!scope) return;
    var chips = scope.querySelectorAll("[data-filter]"), items = scope.querySelectorAll("[data-tags]"), count = scope.querySelector("[data-count]");
    function apply(val, pushHash) {
      var shown = 0;
      items.forEach(function (it) {
        var ok = val === "all" || (" " + it.getAttribute("data-tags") + " ").indexOf(" " + val + " ") > -1;
        it.hidden = !ok; if (ok) { shown++; it.classList.add("in"); }
      });
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-filter") === val ? "true" : "false"); });
      if (count) count.textContent = "Showing " + shown + " of " + items.length + " projects";
      if (pushHash && window.history && history.replaceState) history.replaceState(null, "", val === "all" ? location.pathname : "#" + val);
    }
    chips.forEach(function (c) { c.addEventListener("click", function () { apply(c.getAttribute("data-filter"), true); }); });
    var start = (location.hash || "").replace("#", "");
    var valid = Array.prototype.some.call(chips, function (c) { return c.getAttribute("data-filter") === start; });
    apply(valid ? start : "all", false);
  }

  /* Accessible tabs on the Capabilities page */
  function tabs() {
    var wrap = doc.querySelector("[data-tabs]");
    if (!wrap) return;
    var tabEls = Array.prototype.slice.call(wrap.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(wrap.querySelectorAll('[role="tabpanel"]'));
    function select(i, focus) {
      tabEls.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1;
        panels[n].hidden = !on;
        if (on && focus) t.focus();
      });
      if (window.history && history.replaceState) history.replaceState(null, "", "#" + tabEls[i].id.replace("tab-", ""));
    }
    tabEls.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i, false); });
      t.addEventListener("keydown", function (e) {
        var n = tabEls.length, k = e.key;
        if (k === "ArrowDown" || k === "ArrowRight") { e.preventDefault(); select((i + 1) % n, true); }
        else if (k === "ArrowUp" || k === "ArrowLeft") { e.preventDefault(); select((i - 1 + n) % n, true); }
        else if (k === "Home") { e.preventDefault(); select(0, true); }
        else if (k === "End") { e.preventDefault(); select(n - 1, true); }
      });
    });
    var start = 0, hash = (location.hash || "").replace("#", "");
    tabEls.forEach(function (t, i) { if (t.id === "tab-" + hash) start = i; });
    select(start, false);
  }

  /* Copy-to-clipboard */
  function copyButtons() {
    var btns = doc.querySelectorAll("[data-copy]");
    btns.forEach(function (b) {
      if (!navigator.clipboard || !navigator.clipboard.writeText) { b.hidden = true; return; }
      var status = b.parentNode.querySelector("[data-copy-status]"), label = b.textContent;
      b.addEventListener("click", function () {
        navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function () {
          if (status) status.textContent = "Copied to clipboard";
          b.textContent = "Copied";
          setTimeout(function () { b.textContent = label; if (status) status.textContent = ""; }, 2200);
        }, function () { if (status) status.textContent = "Copy failed. Please select the text instead."; });
      });
    });
  }

  /* Case-study table of contents with scroll-spy */
  function toc() {
    var links = doc.querySelectorAll("[data-toc] a[href^='#']");
    if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {};
    links.forEach(function (a) { var s = doc.getElementById(a.getAttribute("href").slice(1)); if (s) map[s.id] = a; });
    function mark(id) { links.forEach(function (a) { a.classList.remove("active"); a.removeAttribute("aria-current"); }); if (map[id]) { map[id].classList.add("active"); map[id].setAttribute("aria-current", "location"); } }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) mark(en.target.id); });
    }, { rootMargin: "-20% 0px -65% 0px", threshold: 0 });
    Object.keys(map).forEach(function (id) { io.observe(doc.getElementById(id)); });
    var first = links[0].getAttribute("href").slice(1); mark(first);
  }

  /* Soft pointer-following highlight on cards and the hero (desktop pointers only) */
  function pointerGlow() {
    if (reduce || !finePointer) return;
    doc.querySelectorAll(".card").forEach(function (c) {
      c.addEventListener("pointermove", function (e) {
        var r = c.getBoundingClientRect();
        c.style.setProperty("--x", (e.clientX - r.left) + "px"); c.style.setProperty("--y", (e.clientY - r.top) + "px");
      });
    });
    var hero = doc.querySelector(".hero");
    if (hero) {
      var raf = 0;
      hero.addEventListener("pointermove", function (e) {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          var r = hero.getBoundingClientRect();
          hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
          hero.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
          raf = 0;
        });
      });
    }
  }

  /* Back to top */
  function toTop() {
    var b = doc.querySelector("[data-top]");
    if (!b) return;
    function update() { b.classList.toggle("show", (window.pageYOffset || root.scrollTop) > 700); }
    window.addEventListener("scroll", update, { passive: true }); update();
    b.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  }
})();
