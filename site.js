(function () {
  'use strict';
  // Ohne Cookies und ohne Speichern: Das Skript liest nur Browsersprache und Herkunftsseite, im Browser selbst.
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Animationen nur abspielen, solange sie zu sehen sind; Knopf zum Anhalten (WCAG 2.2.2)
  var boxes = document.querySelectorAll('.anim-box');
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-paused', !e.isIntersecting); });
    }, { threshold: 0.3 });
    Array.prototype.forEach.call(boxes, function (box) {
      var svg = box.querySelector('.anim');
      svg.classList.add('is-paused');
      io.observe(svg);
    });
  }
  if (!reduce) {
    Array.prototype.forEach.call(boxes, function (box) {
      var svg = box.querySelector('.anim'), btn = box.querySelector('.anim-toggle');
      if (!btn) return;
      btn.hidden = false;
      btn.addEventListener('click', function () {
        var stop = !svg.classList.contains('is-stopped');
        svg.classList.toggle('is-stopped', stop);
        btn.classList.toggle('is-play', stop);
        btn.querySelector('span').textContent = stop ? btn.getAttribute('data-play') : btn.getAttribute('data-pause');
      });
    });
  }

  // Screenshots per Klick vergrößern (natives <dialog>, schließt per Klick, Esc oder ×)
  var de = (document.documentElement.lang || 'de').slice(0, 2) === 'de';
  var shots = document.querySelectorAll('img.shot-img');
  if (shots.length && typeof HTMLDialogElement === 'function') {
    var dlg = document.createElement('dialog'), big = document.createElement('img'),
        close = document.createElement('button');
    dlg.className = 'zoom';
    close.type = 'button';
    close.className = 'zoom-close';
    close.setAttribute('aria-label', de ? 'Schließen' : 'Close');
    close.textContent = '×';
    dlg.appendChild(big);
    dlg.appendChild(close);
    document.body.appendChild(dlg);
    dlg.addEventListener('click', function () { dlg.close(); });
    Array.prototype.forEach.call(shots, function (img) {
      var open = function () { big.src = img.src; big.alt = img.alt; dlg.showModal(); };
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', (de ? 'Vergrößern: ' : 'Enlarge: ') + img.alt);
      img.addEventListener('click', open);
      img.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
  }

  // Umschalter zwischen Aufnahmen (ohne Skript stehen alle untereinander, Filme nur als Standbild).
  // Filme (Startseite): Der Film des sichtbaren Reiters läuft stumm, solange er im Bild ist. Am Ende bleibt das letzte
  // Bild 3 s stehen, dann folgt der nächste Reiter, im Kreis. Ein Klick spielt den Film des Reiters von vorn. Der nächste
  // Film lädt im Hintergrund. Bei reduzierter Bewegung, verweigertem Abspielen (iPhone im Stromsparmodus) oder einem
  // Fehler bleibt nur das Standbild (poster).
  Array.prototype.forEach.call(document.querySelectorAll('.shot-switch'), function (fig) {
    var bar = fig.querySelector('.switch'), buttons = bar.querySelectorAll('button'),
        views = fig.querySelectorAll('.switch-views > div'),
        films = Array.prototype.map.call(views, function (v) { return v.querySelector('video'); }),
        watch = !reduce && films.some(Boolean) && 'IntersectionObserver' in window,
        still = reduce, seen = !watch, cur = 0, timer = 0;
    var after = function (k) { return (k + 1) % views.length; };
    var hold = function () { timer = setTimeout(function () { show(after(cur)); }, 3000); };
    var stop = function () {
      still = true;
      clearTimeout(timer);
      films.forEach(function (f) { if (f) f.pause(); });
    };
    var play = function () {
      var f = films[cur], p;
      if (still || !seen || !f) return;
      p = f.play();
      if (p && p.catch) p.catch(function (e) { if (e.name !== 'AbortError') stop(); });
    };
    var show = function (i) {
      clearTimeout(timer);
      cur = i;
      Array.prototype.forEach.call(views, function (v, k) { v.hidden = k !== i; });
      Array.prototype.forEach.call(buttons, function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      films.forEach(function (f, k) {
        if (!f) return;
        if (k !== i) f.pause();
        if (f.currentTime) f.currentTime = 0;  // von vorn; verborgene Filme stehen so schon am Anfang bereit
      });
      play();
    };
    films.forEach(function (f, k) {
      if (!f) return;
      f.addEventListener('playing', function () {
        var n = films[after(k)];
        if (n && !still && n.preload === 'none') { n.preload = 'auto'; if (!n.readyState) n.load(); }
      });
      f.addEventListener('ended', function () { if (k === cur && !still) hold(); });
      f.addEventListener('error', function () { if (k === cur) stop(); });
    });
    Array.prototype.forEach.call(buttons, function (b, k) { b.addEventListener('click', function () { show(k); }); });
    if (watch) {
      new IntersectionObserver(function (entries) {
        var f = films[cur];
        seen = entries[0].isIntersecting;
        if (still || !f) return;
        clearTimeout(timer);
        if (!seen) f.pause();
        else if (f.ended) hold();
        else play();
      }, { threshold: 0.3 }).observe(fig);
    }
    bar.hidden = false;
    show(0);
    fig.classList.add('is-live');  // ab hier schaltet das Skript (vorher zeigt das CSS mit Skript nur die erste Ansicht)
  });

  // Sprachhinweis für Besucher von außerhalb, deren Browsersprache nicht zur Seite passt
  var hint = document.getElementById('lang-hint');
  if (hint) {
    var page = (document.documentElement.lang || 'de').slice(0, 2);
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
    var first = String(langs[0] || '').slice(0, 2).toLowerCase();
    var internal = false;
    try { internal = !!document.referrer && new URL(document.referrer).host === location.host; } catch (e) { /* egal */ }
    var show = first !== '' && (page === 'de' ? first !== 'de' : first === 'de');
    if (show && !internal) {
      hint.hidden = false;
      hint.querySelector('button').addEventListener('click', function () { hint.hidden = true; });
    }
  }
})();

(function () {
  'use strict';
  // Menü auf schmalen Bildschirmen: Der Knopf blendet die Navigation ein und aus. Ohne Skript steht sie sichtbar da.
  var btn = document.querySelector('.nav-toggle'), menu = document.getElementById('site-nav');
  if (!btn || !menu) return;
  var set = function (open, focusFirst) {
    menu.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open && focusFirst) { var first = menu.querySelector('a'); if (first) first.focus(); }
  };
  var isOpen = function () { return btn.getAttribute('aria-expanded') === 'true'; };
  btn.addEventListener('click', function () { set(!isOpen(), true); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen()) { set(false); btn.focus(); }
  });
  document.addEventListener('click', function (e) { if (isOpen() && !e.target.closest('.nav')) set(false); });
  var wide = window.matchMedia ? window.matchMedia('(min-width: 1001px)') : null;
  if (wide && wide.addEventListener) wide.addEventListener('change', function (e) { if (e.matches) set(false); });
})();

