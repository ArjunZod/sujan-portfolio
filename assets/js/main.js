(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var videos = window.VIDEOS || [];
  var byId = {};
  videos.forEach(function (v) { byId[v.id] = v; });

  /* ---------------- helpers ---------------- */
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var nfPlain = new Intl.NumberFormat("en-US");
  function fmtDate(d) {
    return new Date(d + "T00:00:00").toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  }
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

  function thumb(v) {
    return "assets/img/thumbs/" + v.id + (v.vertical ? "-v" : "") + ".webp";
  }

  function card(v, opts) {
    opts = opts || {};
    var b = el("button", "vcard" + (v.vertical ? " vcard--v" : "") + (opts.big ? " vcard--big" : ""));
    b.type = "button";
    b.setAttribute("data-play", v.id);
    b.setAttribute("aria-label", "Play " + v.title + ", " + v.kind + ", " + v.len);
    if (opts.role) b.setAttribute("role", opts.role);
    var w = v.vertical ? 720 : 1280, h = v.vertical ? 1280 : 720;
    b.innerHTML =
      '<span class="vcard__media">' +
        '<img src="' + esc(opts.src || thumb(v)) + '" alt="" width="' + w + '" height="' + h + '" loading="lazy" decoding="async">' +
        '<span class="vcard__play">' + PLAY + "</span>" +
        '<span class="vcard__len">' + (v.res === "4K" ? '<b title="Uploaded in 4K">4K</b>' : "") + esc(v.len) + "</span>" +
      "</span>" +
      '<span class="vcard__body">' +
        '<span class="vcard__kind">' + esc(v.kind) + "</span>" +
        '<span class="vcard__title">' + esc(v.title) + "</span>" +
        (opts.noMeta ? "" : '<span class="vcard__meta">' + fmtDate(v.date) + " · " + nfPlain.format(v.views) + " views</span>") +
      "</span>";
    return b;
  }

  function mount(sel, list, opts) {
    var host = document.querySelector(sel);
    if (!host) return;
    list.forEach(function (v) {
      var c = card(v, opts);
      if (host.getAttribute("role") === "list") {
        var li = el("div"); li.setAttribute("role", "listitem"); li.appendChild(c); host.appendChild(li);
      } else host.appendChild(c);
    });
  }

  /* ---------------- render the films ---------------- */
  var g = function (name) { return videos.filter(function (v) { return v.group === name; }); };
  var featured = videos.filter(function (v) { return v.featured; })[0];
  if (featured) mount("#feature-media", [featured], { big: true });
  mount("#series-trailer", g("baali2-trailer"), { big: true });
  mount("#series-episodes", g("baali2"));
  mount("#glimpses", g("glimpses"));
  mount("#shorts", g("shorts"));
  mount("#next-media", g("next"), { big: true });

  /* ---------------- owner edits (Drive) ---------------- */
  (function () {
    var host = document.getElementById("edits-list");
    if (!host) return;
    var edits = (window.OWNER_EDITS || []).filter(function (e) { return e && (e.file || e.drive || e.youtube); });
    if (!edits.length) {
      host.innerHTML =
        '<div class="edits-soon" data-reveal>' +
          '<div class="soon-frame soon-frame--lead cut"><div class="soon-frame__inner">' +
            "<p>New cuts are on the timeline.</p>" +
            '<span class="tag-soon">Coming soon</span>' +
            "<p>Selected edits, reels and design work arrive here shortly.</p>" +
          "</div></div>" +
          '<div class="soon-row" aria-hidden="true"><div class="soon-frame cut"></div><div class="soon-frame cut"></div><div class="soon-frame cut"></div></div>' +
        "</div>";
      return;
    }
    var allV = edits.every(function (e) { return e.vertical; });
    var grid = el("div", "edits-grid" + (allV ? " edits-grid--v" : ""));
    grid.setAttribute("data-reveal", "");
    edits.forEach(function (e, i) {
      var key = "edit-" + i;
      var v = {
        id: key, title: e.title || "Edit", kind: e.kind || "Edit", len: e.len || "", vertical: !!e.vertical,
        date: e.date || null, views: 0, res: e.res || ""
      };
      byId[key] = { id: key, title: v.title, kind: v.kind, vertical: v.vertical, drive: e.drive, youtube: e.youtube, file: e.file, fileSm: e.fileSm, poster: e.poster };
      var poster = e.poster || (e.drive ? "https://drive.google.com/thumbnail?id=" + encodeURIComponent(e.drive) + "&sz=w1280"
                                        : "https://i.ytimg.com/vi/" + encodeURIComponent(e.youtube) + "/maxresdefault.jpg");
      var c = card(v, { noMeta: true, src: poster });
      if (!e.len) c.querySelector(".vcard__len").remove();
      c.querySelector(".vcard__title").lang = "en";
      grid.appendChild(c);
    });
    host.appendChild(grid);
  })();

  /* ---------------- Instagram details (placeholder until filled) ---------------- */
  (function () {
    var ig = window.INSTAGRAM, card = document.getElementById("ig-card");
    if (!ig || !card) return;
    if (ig.url) card.href = ig.url;
    if (ig.handle) card.querySelector(".ccard__v").textContent = "@" + ig.handle;
    var note = card.querySelector(".ccard__note");
    if (ig.followers || ig.note) {
      note.textContent = [ig.followers ? ig.followers + " followers" : "", ig.note || ""].filter(Boolean).join(" · ");
      card.removeAttribute("data-placeholder");
    }
  })();

  /* ---------------- player dialog ---------------- */
  var dlg = document.getElementById("player");
  var frame = document.getElementById("player-frame");
  var ttl = document.getElementById("player-title");
  var yt = document.getElementById("player-yt");
  var lastFocus = null;

  function openDialog() {
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    document.body.style.overflow = "hidden";
  }
  function stopMedia() {
    var m = frame.querySelector("video");
    if (m) { m.pause(); m.removeAttribute("src"); m.load(); }
  }
  function closeDialog() {
    stopMedia();
    frame.innerHTML = "";
    if (dlg.open) { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); }
  }
  dlg.addEventListener("close", function () {
    stopMedia();
    frame.innerHTML = "";
    document.body.style.overflow = "";
    dlg.classList.remove("is-v", "is-photo");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  });

  function play(id) {
    var v = byId[id];
    if (!v) return;
    lastFocus = document.activeElement;
    dlg.classList.toggle("is-v", !!v.vertical);
    dlg.classList.remove("is-photo");
    yt.hidden = !!v.file;
    if (v.file) { playFile(v); return; }
    var src, link;
    if (v.drive) {
      src = "https://drive.google.com/file/d/" + encodeURIComponent(v.drive) + "/preview";
      link = "https://drive.google.com/file/d/" + encodeURIComponent(v.drive) + "/view";
      yt.textContent = "Open in Drive";
    } else {
      var vid = v.youtube || v.id;
      src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(vid) +
            "?autoplay=1&rel=0&playsinline=1&modestbranding=1&color=white";
      link = (v.vertical ? "https://www.youtube.com/shorts/" : "https://www.youtube.com/watch?v=") + encodeURIComponent(vid);
      yt.textContent = "Open on YouTube";
    }
    var f = document.createElement("iframe");
    f.src = src;
    f.title = v.title;
    f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen; web-share; compute-pressure";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.setAttribute("data-video", v.youtube || v.id);
    frame.innerHTML = "";
    frame.appendChild(f);
    var showKind = v.kind && v.title.toLowerCase().indexOf(v.kind.toLowerCase()) === -1;
    ttl.textContent = v.title + (showKind ? " · " + v.kind : "");
    yt.href = link;
    openDialog();
    document.getElementById("player-close").focus();
  }

  /* self-hosted edits: the video element exists only after a click, so nothing loads before it */
  function playFile(v) {
    var c = navigator.connection;
    var light = c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ""));
    var m = document.createElement("video");
    m.controls = true;
    m.playsInline = true;
    m.setAttribute("playsinline", "");
    m.preload = "metadata";
    if (v.poster) m.poster = v.poster;
    m.src = light && v.fileSm ? v.fileSm : v.file;
    m.setAttribute("aria-label", v.title);
    m.setAttribute("data-video", v.id);
    frame.innerHTML = "";
    frame.appendChild(m);
    ttl.textContent = v.title + (v.kind ? " · " + v.kind : "");
    yt.removeAttribute("href");
    openDialog();
    var p = m.play();
    if (p && p.catch) p.catch(function () {});   // blocked autoplay: the controls stay
    m.focus();
  }

  function photo(src, alt) {
    yt.hidden = false;
    lastFocus = document.activeElement;
    dlg.classList.remove("is-v");
    dlg.classList.add("is-photo");
    frame.innerHTML = "";
    var im = new Image();
    im.src = src; im.alt = alt || "";
    frame.appendChild(im);
    ttl.textContent = alt || "";
    yt.textContent = "";
    yt.removeAttribute("href");
    openDialog();
    document.getElementById("player-close").focus();
  }

  document.addEventListener("click", function (e) {
    var p = e.target.closest("[data-play]");
    if (p) { e.preventDefault(); play(p.getAttribute("data-play")); return; }
    var ph = e.target.closest("[data-photo]");
    if (ph) { e.preventDefault(); var i = ph.querySelector("img"); photo(ph.getAttribute("data-photo"), i ? i.alt : ""); }
  });
  document.getElementById("player-close").addEventListener("click", closeDialog);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) closeDialog(); });

  /* ---------------- nav ---------------- */
  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav__toggle");
  var menu = document.getElementById("menu");
  function setMenu(open) {
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    menu.classList.toggle("is-open", open);
  }
  toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  var onScroll = function () { nav.classList.toggle("is-solid", window.scrollY > 40); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------------- hero loop: short, muted, silent file; never with reduced motion or data saver ---------------- */
  (function () {
    var v = document.querySelector(".hero__video");
    if (!v) return;
    var saver = navigator.connection && navigator.connection.saveData;
    if (reduce || saver) return;          // the poster frame stays
    var src = window.matchMedia("(min-width: 960px)").matches ? v.dataset.srcLg : v.dataset.srcSm;
    v.src = src;
    v.muted = true;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting) { var q = v.play(); if (q && q.catch) q.catch(function () {}); } else v.pause();
        });
      }).observe(v);
    }
  })();

  /* ---------------- reveals ---------------- */
  var targets = document.querySelectorAll("[data-reveal], .vcard");
  if (reduce || !("IntersectionObserver" in window)) {
    targets.forEach(function (t) { t.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (t, i) {
      if (!t.matches("[data-reveal='wipe']") && !t.classList.contains("vcard")) {
        // gentle stagger among siblings
        var sib = t.parentElement ? Array.prototype.indexOf.call(t.parentElement.children, t) : 0;
        t.style.transitionDelay = Math.min(sib, 4) * 70 + "ms";
      }
      io.observe(t);
    });
  }

  /* ---------------- counters ---------------- */
  (function () {
    var nums = document.querySelectorAll(".count[data-count]");
    if (reduce || !("IntersectionObserver" in window)) return;
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        var n = en.target, to = +n.getAttribute("data-count"), t0 = performance.now(), dur = 1600;
        (function step(t) {
          var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
          n.textContent = nfPlain.format(Math.round(to * e));
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    nums.forEach(function (n) { co.observe(n); });
  })();

  /* ---------------- ember light (fine pointers only) ---------------- */
  if (!reduce && window.matchMedia("(pointer: fine)").matches) {
    var em = el("div", "ember");
    em.setAttribute("aria-hidden", "true");
    document.body.appendChild(em);
    var raf = 0, x = 0, y = 0;
    window.addEventListener("pointermove", function (e) {
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(function () {
        em.style.setProperty("--x", x + "px"); em.style.setProperty("--y", y + "px");
        em.classList.add("on"); raf = 0;
      });
    }, { passive: true });
    document.addEventListener("pointerleave", function () { em.classList.remove("on"); });
  }

  /* ---------------- ready ---------------- */
  function ready() {
    requestAnimationFrame(function () {
      root.classList.add("is-ready");
      document.querySelectorAll(".hero [data-reveal]").forEach(function (n, i) {
        n.style.transitionDelay = (300 + i * 110) + "ms";
        n.classList.add("in");
      });
    });
  }
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]).then(ready);
  } else ready();
})();
