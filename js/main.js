/* =============================================================
   Touseef Murtaza — main.js
   Vanilla JS. No build step. No dependencies.
   ============================================================= */
(function () {
  'use strict';

  var doc = document;
  var html = doc.documentElement;
  var body = doc.body;

  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* -----------------------------
     Copyright year
  ------------------------------ */
  var yearEl = doc.getElementById('copyright-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* -----------------------------
     Theme toggle
     - Initialised inline in <head>; this just handles user toggling.
  ------------------------------ */
  var themeToggle = doc.getElementById('theme-toggle');

  function setTheme(theme) {
    html.setAttribute('data-theme', theme);
    try { localStorage.setItem('theme', theme); } catch (_) { /* ignore */ }
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    }
    doc.querySelectorAll('meta[name="theme-color"]').forEach(function (m) {
      m.setAttribute('content', theme === 'light' ? '#fbfbfd' : '#0a0a0f');
    });
  }

  if (themeToggle) {
    setTheme(html.getAttribute('data-theme') || 'light');
    themeToggle.addEventListener('click', function () {
      var current = html.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      setTheme(current === 'light' ? 'dark' : 'light');
    });
  }

  /* -----------------------------
     Mobile menu — open/close + focus trap + Esc + body scroll lock
  ------------------------------ */
  var menu = doc.getElementById('mobile-menu');
  var menuToggle = doc.getElementById('menu-toggle');
  var menuClose = doc.getElementById('menu-close');
  var lastFocused = null;

  function focusables(container) {
    var sel = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"]), input, textarea, select';
    return Array.prototype.slice.call(container.querySelectorAll(sel)).filter(function (el) {
      return !el.hasAttribute('hidden') && el.offsetParent !== null;
    });
  }

  function openMenu() {
    if (!menu) return;
    lastFocused = doc.activeElement;
    menu.hidden = false;
    menuToggle.setAttribute('aria-expanded', 'true');
    body.classList.add('is-locked');
    var f = focusables(menu);
    if (f.length) f[0].focus();
    doc.addEventListener('keydown', onMenuKey);
  }

  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    body.classList.remove('is-locked');
    doc.removeEventListener('keydown', onMenuKey);
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  function onMenuKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu();
      return;
    }
    if (e.key !== 'Tab') return;
    var f = focusables(menu);
    if (!f.length) return;
    var first = f[0];
    var last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && doc.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  if (menuToggle) menuToggle.addEventListener('click', openMenu);
  if (menuClose) menuClose.addEventListener('click', closeMenu);
  if (menu) {
    // Close when any link inside is activated — both same-page anchors and the
    // Calendly CTA, so the modal isn't stacked behind an open menu.
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
  }

  // Close mobile menu if viewport widens beyond mobile breakpoint
  var mqDesktop = window.matchMedia('(min-width: 960px)');
  function onMq(e) { if (e.matches) closeMenu(); }
  if (mqDesktop.addEventListener) mqDesktop.addEventListener('change', onMq);
  else if (mqDesktop.addListener) mqDesktop.addListener(onMq);

  /* -----------------------------
     Calendly booking
     - Booking buttons (.js-calendly) open our booking modal (event details +
       Calendly's calendar) so visitors book without leaving the site. Their href is the real booking URL (with UTM
       tags per placement), so no-JS, right-click and modifier-clicks still work.
     - The widget script loads on intent (hover, focus, touch) or when the Contact
       section approaches, never for every visitor up front.
     - If the script is blocked, clicks fall through to the plain link (a real
       user gesture, so popup blockers don't interfere). If it's merely slow, the
       button shows a spinner and then navigates in the same tab.
     - The Contact section renders an inline calendar once the script is ready.
  ------------------------------ */
  var CAL_JS = 'https://assets.calendly.com/assets/external/widget.js';
  var CAL_CSS = 'https://assets.calendly.com/assets/external/widget.css';
  var calState = 'idle'; // idle | loading | ready | failed
  var calWaiters = [];

  function calendlyReady() {
    return !!(window.Calendly && typeof window.Calendly.initInlineWidget === 'function');
  }
  function onCalendly(fn) {
    if (calState === 'ready') fn(true);
    else if (calState === 'failed') fn(false);
    else calWaiters.push(fn);
  }
  function settleCalendly(ok) {
    calState = ok ? 'ready' : 'failed';
    var w = calWaiters; calWaiters = [];
    w.forEach(function (fn) { fn(ok); });
  }
  function loadCalendly() {
    if (calState !== 'idle') return;
    if (calendlyReady()) { settleCalendly(true); return; }
    calState = 'loading';
    var css = doc.createElement('link');
    css.rel = 'stylesheet'; css.href = CAL_CSS;
    doc.head.appendChild(css);
    var js = doc.createElement('script');
    js.src = CAL_JS; js.async = true;
    js.onload = function () { settleCalendly(calendlyReady()); };
    js.onerror = function () { settleCalendly(false); };
    doc.head.appendChild(js);
  }
  // Embed options. The booking modal and the Contact card show the event details
  // themselves, so Calendly shows only the calendar. Its cookie banner is hidden at
  // the owner's request. Theme colours apply on paid Calendly plans only.
  function embedUrl(href) {
    var dark = html.getAttribute('data-theme') === 'dark';
    var theme = dark
      ? '&background_color=14141c&text_color=f4f4f6&primary_color=818cf8'
      : '&primary_color=4f46e5';
    return href.replace(/&amp;/g, '&') + (href.indexOf('?') === -1 ? '?' : '&') +
      'hide_event_type_details=1&hide_landing_page_details=1&hide_gdpr_banner=1' + theme;
  }

  function warm(e) {
    if (e.target.closest && e.target.closest('.js-calendly')) loadCalendly();
  }
  doc.addEventListener('pointerover', warm, { passive: true });
  doc.addEventListener('touchstart', warm, { passive: true });
  doc.addEventListener('focusin', warm);

  // Booking modal: our own <dialog> with the event details, Calendly's calendar inside.
  var modal = doc.getElementById('booking-modal');
  var modalEmbed = doc.getElementById('bm-embed');
  var modalFallback = doc.getElementById('bm-fallback');
  var mountedHref = null;
  function track(name, label) { if (window.tmEvent) window.tmEvent(name, label); }

  function mountInto(container, href) {
    container.classList.remove('is-ready', 'is-failed', 'is-sized');
    container.style.height = '';
    var old = container.querySelector('.calendly-inline-widget, iframe');
    if (old) old.remove();
    loadCalendly();
    onCalendly(function (ok) {
      if (!ok) { container.classList.add('is-failed'); return; }
      // No resize:true: Calendly's handler resizes every embed on the page from any
      // embed's message. We size each container from its own iframe below.
      window.Calendly.initInlineWidget({ url: embedUrl(href), parentElement: container });
      container.classList.add('is-ready');
    });
  }

  function openBooking(href) {
    if (modalFallback) modalFallback.setAttribute('href', href);
    if (mountedHref !== href) { mountedHref = href; mountInto(modalEmbed, href); }
    if (!modal.open) {
      modal.showModal();
      var placement = /utm_content=([^&]+)/.exec(href.replace(/&amp;/g, '&'));
      track('book_open', placement ? decodeURIComponent(placement[1]) : '');
    }
    body.classList.add('modal-open');
  }
  if (modal) {
    modal.addEventListener('close', function () { body.classList.remove('modal-open'); });
    // Click on the dimmed backdrop (the dialog element itself, outside the shell) closes it.
    modal.addEventListener('click', function (e) { if (e.target === modal) modal.close(); });
    doc.getElementById('bm-close').addEventListener('click', function () { modal.close(); });
  }

  doc.addEventListener('click', function (e) {
    var trigger = e.target.closest('.js-calendly');
    if (!trigger || !modal) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = trigger.getAttribute('href');
    if (!href) return;
    loadCalendly();
    if (calState === 'failed') return; // Calendly blocked: let the link open its page
    e.preventDefault();
    openBooking(href);
  });

  // When a booking completes in either calendar, confirm it in our own UI too.
  window.addEventListener('message', function (e) {
    if (e.origin !== 'https://calendly.com' || !e.data) return;
    // Calendly reports its content height once it has rendered: only then drop the placeholder.
    if (e.data.event === 'calendly.page_height') {
      var h = parseInt(e.data.payload && e.data.payload.height, 10);
      if (!(h >= 200)) return; // ignore heights reported while Calendly is still loading
      [modalEmbed, doc.getElementById('booking-embed')].forEach(function (c) {
        var frame = c && c.querySelector('iframe');
        if (frame && frame.contentWindow === e.source) {
          c.style.height = h + 'px';
          c.classList.add('is-sized');
        }
      });
      return;
    }
    if (e.data.event !== 'calendly.event_scheduled') return;
    track('book_scheduled');
    [modal, doc.getElementById('booking-embed')].forEach(function (root) {
      if (!root) return;
      var frame = root.querySelector('iframe');
      if (!frame || frame.contentWindow !== e.source) return;
      var note = root.closest('.booking-modal, .booking').querySelector('.bm-booked');
      if (note) note.hidden = false;
    });
  });

  // Inline calendar in Contact: load as the section approaches the viewport.
  var bookingEmbed = doc.getElementById('booking-embed');
  function mountInline() {
    if (bookingEmbed.classList.contains('is-ready')) return;
    mountInto(bookingEmbed, bookingEmbed.getAttribute('data-url'));
  }
  if (bookingEmbed) {
    if ('IntersectionObserver' in window) {
      var bio = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { bio.disconnect(); mountInline(); }
      }, { rootMargin: '600px 0px' });
      bio.observe(bookingEmbed);
    } else {
      mountInline();
    }
  }

  /* -----------------------------
     Header border once the page scrolls
     (anchor scrolling itself is handled by CSS scroll-behavior + scroll-padding)
  ------------------------------ */
  var header = doc.getElementById('site-header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* -----------------------------
     Reveal on scroll: one gentle fade-up per element, staggered within a group
  ------------------------------ */
  var revealEls = Array.prototype.slice.call(doc.querySelectorAll('.reveal'));
  if (!('IntersectionObserver' in window) || prefersReducedMotion) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    // Stagger siblings that share a parent (e.g. cards in a grid), capped.
    revealEls.forEach(function (el) {
      var sibs = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.classList.contains('reveal'); });
      var i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i, 5) * 70 + 'ms');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* -----------------------------
     Active section highlight in primary nav
  ------------------------------ */
  if ('IntersectionObserver' in window) {
    var sections = ['services', 'engagement', 'results', 'process', 'why', 'testimonials', 'open-source', 'faq', 'contact']
      .map(function (id) { return doc.getElementById(id); })
      .filter(Boolean);

    var navLinks = Array.prototype.slice.call(doc.querySelectorAll('.nav-desktop .nav-link'));
    var bySection = {};
    navLinks.forEach(function (l) {
      var href = l.getAttribute('href') || '';
      if (href.charAt(0) === '#') bySection[href.slice(1)] = l;
    });

    function setActive(id) {
      navLinks.forEach(function (l) { l.classList.remove('is-active'); });
      var alias = { engagement: 'services', why: 'process', testimonials: 'process', 'open-source': 'process' };
      var link = bySection[id] || bySection[alias[id]];
      if (link) link.classList.add('is-active');
    }

    var sio = new IntersectionObserver(function (entries) {
      // Pick the entry with the largest intersection ratio
      var best = null;
      entries.forEach(function (e) {
        if (e.isIntersecting && (!best || e.intersectionRatio > best.intersectionRatio)) best = e;
      });
      if (best) setActive(best.target.id);
    }, {
      // A horizontal band roughly in the middle of the viewport
      rootMargin: '-40% 0px -50% 0px',
      threshold: [0, 0.25, 0.5, 0.75, 1]
    });

    sections.forEach(function (s) { sio.observe(s); });
  }

  /* -----------------------------
     Contact form — validation + Resend-backed POST to api/contact.php
  ------------------------------ */
  var form = doc.getElementById('contact-form');
  if (form) {
    var nameEl = doc.getElementById('cf-name');
    var emailEl = doc.getElementById('cf-email');
    var msgEl = doc.getElementById('cf-message');
    var companyEl = doc.getElementById('cf-company');
    var success = doc.getElementById('cf-success');
    var failure = doc.getElementById('cf-failure');
    var submitBtn = form.querySelector('.form-submit');

    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    function setError(input, message) {
      var row = input.closest('.form-row');
      var errorId = input.getAttribute('aria-describedby');
      var errorEl = errorId ? doc.getElementById(errorId) : null;
      if (message) {
        row.classList.add('has-error');
        input.setAttribute('aria-invalid', 'true');
        if (errorEl) errorEl.textContent = message;
      } else {
        row.classList.remove('has-error');
        input.removeAttribute('aria-invalid');
        if (errorEl) errorEl.textContent = '';
      }
    }

    function validateName() {
      var v = (nameEl.value || '').trim();
      if (!v) { setError(nameEl, 'Please tell me your name.'); return false; }
      if (v.length < 2) { setError(nameEl, 'Name needs to be at least 2 characters.'); return false; }
      setError(nameEl, '');
      return true;
    }
    function validateEmail() {
      var v = (emailEl.value || '').trim();
      if (!v) { setError(emailEl, 'Please share an email I can reply to.'); return false; }
      if (!emailRe.test(v)) { setError(emailEl, 'That doesn’t look like a valid email.'); return false; }
      setError(emailEl, '');
      return true;
    }
    function validateMessage() {
      var v = (msgEl.value || '').trim();
      if (!v) { setError(msgEl, 'A short message helps me reply faster.'); return false; }
      if (v.length < 10) { setError(msgEl, 'Please write at least 10 characters.'); return false; }
      setError(msgEl, '');
      return true;
    }

    [nameEl, emailEl, msgEl].forEach(function (el) {
      el.addEventListener('blur', function () {
        if (el === nameEl) validateName();
        if (el === emailEl) validateEmail();
        if (el === msgEl) validateMessage();
      });
      el.addEventListener('input', function () {
        var row = el.closest('.form-row');
        if (row.classList.contains('has-error')) {
          if (el === nameEl) validateName();
          if (el === emailEl) validateEmail();
          if (el === msgEl) validateMessage();
        }
      });
    });

    function showFailure(msg) {
      if (!failure) return;
      failure.textContent = msg || 'Could not send your message. Please email touseefmurtaza1993@gmail.com directly.';
      failure.hidden = false;
      failure.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    }
    function clearFeedback() {
      if (success) success.hidden = true;
      if (failure) { failure.hidden = true; failure.textContent = ''; }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearFeedback();
      var ok = [validateName(), validateEmail(), validateMessage()].every(Boolean);
      if (!ok) {
        // Move focus to first invalid field for keyboard users
        var firstInvalid = form.querySelector('.has-error input, .has-error textarea');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var origLabel = submitBtn ? submitBtn.textContent : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending…';
      }
      form.setAttribute('aria-busy', 'true');

      var payload = {
        name: nameEl.value.trim(),
        email: emailEl.value.trim(),
        message: (function () {
          var t = form.querySelector('input[name="topic"]:checked');
          return (t ? '[' + t.value + '] ' : '') + msgEl.value.trim();
        })(),
        company: companyEl ? companyEl.value : ''
      };

      fetch('api/contact.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok, status: res.status, body: body };
        });
      }).then(function (result) {
        if (result.ok && result.body && result.body.ok) {
          if (success) {
            success.hidden = false;
            success.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'nearest' });
          }
          if (window.tmEvent) window.tmEvent('contact_submit');
          form.reset();
          return;
        }
        // Field-level errors from server
        if (result.body && result.body.errors) {
          if (result.body.errors.name) setError(nameEl, result.body.errors.name);
          if (result.body.errors.email) setError(emailEl, result.body.errors.email);
          if (result.body.errors.message) setError(msgEl, result.body.errors.message);
          showFailure('Please fix the highlighted fields and try again.');
          return;
        }
        showFailure((result.body && result.body.error) || null);
      }).catch(function () {
        showFailure(null);
      }).then(function () {
        form.removeAttribute('aria-busy');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = origLabel || 'Send message';
        }
      });
    });
  }

  /* -----------------------------
     Services: play the pipeline diagram once when it scrolls into view
  ------------------------------ */
  var pipeline = doc.querySelector('.pipeline');
  if (pipeline) {
    if (!('IntersectionObserver' in window)) pipeline.classList.add('is-playing');
    else {
      var pio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { pipeline.classList.add('is-playing'); pio.disconnect(); }
      }, { threshold: 0.45 });
      pio.observe(pipeline);
    }
  }

  /* -----------------------------
     Services: glowing card borders that follow the pointer
     - Near a card (within 64px), an arc lights up on the border side facing the
       cursor and glides around as the cursor moves (shortest way round).
     - Pointer devices only; on touch screens it stays off. Reduced motion: the arc
       jumps to position instead of gliding.
  ------------------------------ */
  (function glowCards() {
    var cards = Array.prototype.slice.call(doc.querySelectorAll('.service-card'));
    if (!cards.length || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var PROXIMITY = 64;
    var state = cards.map(function () { return { cur: 0, target: 0, active: false, seen: false }; });
    var px = null, py = null, frame = 0;

    function setActive(card, s, on) {
      if (s.active === on) return;
      s.active = on;
      card.classList.toggle('is-glowing', on);
    }
    function update() {
      frame = 0;
      var gliding = false;
      cards.forEach(function (card, i) {
        var s = state[i];
        if (px === null) { setActive(card, s, false); return; }
        var r = card.getBoundingClientRect();
        var near = px > r.left - PROXIMITY && px < r.right + PROXIMITY &&
                   py > r.top - PROXIMITY && py < r.bottom + PROXIMITY;
        setActive(card, s, near);
        if (!near) { s.seen = false; return; }
        var target = Math.atan2(py - (r.top + r.height / 2), px - (r.left + r.width / 2)) * 180 / Math.PI + 90;
        if (!s.seen || prefersReducedMotion) {
          // First frame near this card (or reduced motion): jump straight to the cursor's side.
          s.cur = s.target = target; s.seen = true;
        } else {
          s.target = s.cur + ((((target - s.cur) % 360) + 540) % 360 - 180); // shortest way round
          s.cur += (s.target - s.cur) * 0.22;
          if (Math.abs(s.target - s.cur) > 0.4) gliding = true;
        }
        card.style.setProperty('--glow-start', s.cur.toFixed(1));
      });
      if (gliding) frame = requestAnimationFrame(update);
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }

    doc.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      px = e.clientX; py = e.clientY; schedule();
    }, { passive: true });
    doc.documentElement.addEventListener('pointerleave', function () { px = py = null; schedule(); });
    window.addEventListener('scroll', function () { if (px !== null) schedule(); }, { passive: true });
  })();

  /* -----------------------------
     Hero: 3D neural network around the photo
     - A sphere of nodes linked to their nearest neighbours; light pulses travel
       along the links and hop between nodes, like signals through a model.
     - Drawn on two canvases: the back half behind the photo, the front half in
       front of it, fading out over the photo so it frames the face.
     - Pauses off-screen and in hidden tabs; a still frame for reduced motion.
  ------------------------------ */
  (function neuralNetwork() {
    var back = doc.querySelector('.neural-back');
    var front = doc.querySelector('.neural-front');
    var stage = back && back.parentElement;
    if (!back || !front || !back.getContext) return;
    var bctx = back.getContext('2d');
    var fctx = front.getContext('2d');
    var still = prefersReducedMotion;
    var small = window.matchMedia('(max-width: 639px)').matches;
    var N = small ? 64 : 110;
    var K = 3;                       // links per node
    var F = 4.5;                     // perspective distance (sphere radii)
    var MAX_PULSES = small ? 6 : 12;
    // Plays fully as an entrance, then settles so it doesn't pull attention from the text.
    var INTRO = 6, SETTLE = 2, age = 0, energy = 1;

    // Nodes on a Fibonacci sphere with a little radial jitter.
    var nodes = [];
    var golden = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2;
      var r = Math.sqrt(1 - y * y);
      var j = 0.9 + Math.random() * 0.2;
      nodes.push({ x: Math.cos(golden * i) * r * j, y: y * j, z: Math.sin(golden * i) * r * j, flash: 0, px: 0, py: 0, pz: 0, ps: 1 });
    }
    // Link each node to its K nearest neighbours.
    var edges = [];
    var adj = nodes.map(function () { return []; });
    var seen = {};
    nodes.forEach(function (a, ai) {
      nodes.map(function (b, bi) {
        var dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        return { i: bi, d: dx * dx + dy * dy + dz * dz };
      }).sort(function (p, q) { return p.d - q.d; }).slice(1, K + 1).forEach(function (n) {
        var key = ai < n.i ? ai + '-' + n.i : n.i + '-' + ai;
        if (seen[key]) return;
        seen[key] = true;
        adj[ai].push(edges.length); adj[n.i].push(edges.length);
        edges.push([ai, n.i]);
      });
    });

    var pulses = [];
    function spawnPulse() {
      var e = Math.floor(Math.random() * edges.length);
      pulses.push({ e: e, from: edges[e][0], t: 0, speed: 0.55 + Math.random() * 0.5, hops: 2 + Math.floor(Math.random() * 4) });
    }
    if (still) { for (var s0 = 0; s0 < MAX_PULSES; s0++) { spawnPulse(); pulses[s0].t = Math.random(); } }

    // Colours follow the site theme.
    var col = {};
    function hexToRgb(h) {
      h = h.replace('#', '');
      if (h.length === 3) h = h.replace(/./g, '$&$&');
      var n = parseInt(h, 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
    }
    function readColors() {
      var dark = html.getAttribute('data-theme') === 'dark';
      var cs = getComputedStyle(html);
      col.node = hexToRgb((cs.getPropertyValue(dark ? '--accent-text' : '--accent') || '#4f46e5').trim());
      col.pulse = dark ? '196,181,253' : '124,58,237';   // violet signals
      col.edge = col.node;
      col.edgeAlpha = dark ? 0.3 : 0.24;
    }
    readColors();
    new MutationObserver(function () { readColors(); if (still) draw(0); })
      .observe(html, { attributes: true, attributeFilter: ['data-theme'] });

    // Canvas sizing (CSS pixels * device pixel ratio, capped at 2).
    var W = 0, H = 0, dpr = 1;
    function resize() {
      var rect = back.getBoundingClientRect();
      W = rect.width; H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      [back, front].forEach(function (c) {
        c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      });
      [bctx, fctx].forEach(function (c) { c.setTransform(dpr, 0, 0, dpr, 0, 0); });
      if (still) draw(0);
    }

    // Rotation: steady spin plus an eased tilt toward the pointer.
    var spin = 0.6, tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
    if (!still) {
      window.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        aim.y = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / window.innerWidth)) * 0.3;
        aim.x = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / window.innerHeight)) * 0.2;
      }, { passive: true });
    }

    function project() {
      var ay = spin + tilt.y, ax = 0.32 + tilt.x;
      var cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      var R = Math.min(W, H) * 0.39;
      nodes.forEach(function (n) {
        var x = n.x * cy + n.z * sy;
        var z = -n.x * sy + n.z * cy;
        var y = n.y * cx - z * sx;
        z = n.y * sx + z * cx;
        var s = F / (F - z);
        n.px = W / 2 + x * R * s; n.py = H / 2 + y * R * s; n.pz = z; n.ps = s;
      });
    }

    // The front layer never draws over the photo or its badge: it is hidden inside the
    // photo's frame (the canvas overhangs it by 22% each side) plus a small clear margin.
    var inset = 0.22 / 1.44;
    function faceFade(x, y) {
      var dx = Math.min(x / W - inset, 1 - inset - x / W);
      var dy = Math.min(y / H - inset, 1 - inset - y / H);
      var d = Math.min(dx, dy);           // > 0 inside the photo, < 0 outside
      if (d > -0.012) return 0;
      return Math.min(1, (-d - 0.012) / 0.05);
    }

    function draw(dt) {
      project();
      bctx.clearRect(0, 0, W, H);
      fctx.clearRect(0, 0, W, H);
      // Hard boundary: the front layer can never paint inside the photo frame.
      fctx.save();
      fctx.beginPath();
      fctx.rect(0, 0, W, H);
      fctx.rect(inset * W, inset * H, (1 - 2 * inset) * W, (1 - 2 * inset) * H);
      fctx.clip('evenodd');
      bctx.lineWidth = fctx.lineWidth = 1;

      edges.forEach(function (e) {
        var a = nodes[e[0]], b = nodes[e[1]];
        var z = (a.pz + b.pz) / 2;
        var ctx = z < 0 ? bctx : fctx;
        var alpha = col.edgeAlpha * (0.45 + 0.55 * (z + 1) / 2);
        if (z >= 0) alpha *= faceFade((a.px + b.px) / 2, (a.py + b.py) / 2);
        if (alpha < 0.01) return;
        ctx.strokeStyle = 'rgba(' + col.edge + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(a.px, a.py); ctx.lineTo(b.px, b.py); ctx.stroke();
      });

      nodes.forEach(function (n) {
        var ctx = n.pz < 0 ? bctx : fctx;
        var depth = (n.pz + 1) / 2;
        var alpha = (0.45 + 0.55 * depth) * (n.pz >= 0 ? faceFade(n.px, n.py) : 1);
        if (alpha < 0.02) return;
        var rad = (1.3 + 1.9 * depth) * n.ps + n.flash * 2.5;
        if (n.flash > 0.05) {
          ctx.fillStyle = 'rgba(' + col.pulse + ',' + (0.22 * n.flash * alpha).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(n.px, n.py, rad * 3, 0, 6.2832); ctx.fill();
        }
        ctx.fillStyle = 'rgba(' + col.node + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(n.px, n.py, rad, 0, 6.2832); ctx.fill();
        n.flash = Math.max(0, n.flash - dt * 1.6);
      });

      pulses.forEach(function (p) {
        var e = edges[p.e];
        var a = nodes[p.from], b = nodes[e[0] === p.from ? e[1] : e[0]];
        var x = a.px + (b.px - a.px) * p.t, y = a.py + (b.py - a.py) * p.t, z = a.pz + (b.pz - a.pz) * p.t;
        var ctx = z < 0 ? bctx : fctx;
        var alpha = (0.5 + 0.5 * (z + 1) / 2) * (z >= 0 ? faceFade(x, y) : 1);
        if (alpha < 0.02) return;
        ctx.fillStyle = 'rgba(' + col.pulse + ',' + (0.25 * alpha).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(' + col.pulse + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.2832); ctx.fill();
      });
      fctx.restore();
    }

    function step(dt) {
      age += dt;
      energy = age < INTRO ? 1 : Math.max(0.12, 1 - (age - INTRO) / SETTLE * 0.88);
      spin += dt * 0.12 * energy;
      tilt.x += (aim.x - tilt.x) * Math.min(1, dt * 2.5);
      tilt.y += (aim.y - tilt.y) * Math.min(1, dt * 2.5);
      for (var k = pulses.length - 1; k >= 0; k--) {
        var p = pulses[k];
        p.t += dt * p.speed;
        if (p.t < 1) continue;
        var e = edges[p.e];
        var to = e[0] === p.from ? e[1] : e[0];
        nodes[to].flash = 1;
        p.hops -= 1;
        var next = adj[to].filter(function (ei) { return ei !== p.e; });
        if (p.hops <= 0 || !next.length) { pulses.splice(k, 1); continue; }
        p.e = next[Math.floor(Math.random() * next.length)];
        p.from = to; p.t = 0;
      }
      var cap = energy >= 1 ? MAX_PULSES : 3;
      if (pulses.length < cap && Math.random() < dt * (energy >= 1 ? 4 : 0.35)) spawnPulse();
    }

    var running = false, visible = true, last = 0;
    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      step(dt);
      draw(dt);
      requestAnimationFrame(frame);
    }
    function setRunning() {
      var should = !still && visible && !doc.hidden;
      if (should && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      if (!should) running = false;
    }

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
    resize();
    stage.classList.add('is-live');
    if (still) { draw(0); return; }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; setRunning(); }).observe(stage);
    }
    doc.addEventListener('visibilitychange', setRunning);
    setRunning();
  })();

  /* -----------------------------
     Chat assistant
     - Shown only when api/chat.php reports it is configured.
     - The conversation lives in this tab (sessionStorage); the server is stateless.
     - Replies are plain text: HTML is escaped, then **bold** and "- " bullets rendered.
  ------------------------------ */
  var chat = doc.getElementById('chat');
  if (chat && window.fetch) {
    var CHAT_URL = 'api/chat.php';
    var CHAT_KEY = 'chat-v1';
    var MAX_TURNS = 20;
    var launcher = doc.getElementById('chat-launcher');
    var panel = doc.getElementById('chat-panel');
    var log = doc.getElementById('chat-log');
    var chatForm = doc.getElementById('chat-form');
    var input = doc.getElementById('chat-input');
    var sendBtn = doc.getElementById('chat-send');
    var suggestions = doc.getElementById('chat-suggestions');
    var closeBtn = doc.getElementById('chat-close');
    var history = [];   // what the server sees: alternating user/assistant
    var shown = [];     // what the visitor sees: {role, text, action, error}
    var busy = false;

    function save() {
      try { sessionStorage.setItem(CHAT_KEY, JSON.stringify({ history: history, shown: shown })); } catch (_) {}
    }
    function restore() {
      try {
        var saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || 'null');
        if (saved && Array.isArray(saved.history) && Array.isArray(saved.shown)) {
          history = saved.history; shown = saved.shown;
          shown.forEach(function (m) { render(m, false); });
          if (shown.length && suggestions) suggestions.hidden = true;
          limitCheck();
        }
      } catch (_) {}
    }

    function escapeHtml(t) {
      return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function formatReply(text) {
      var out = '', list = false;
      escapeHtml(text).split(/\n+/).forEach(function (line) {
        line = line.trim();
        if (!line) return;
        line = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        var bullet = /^[-*•]\s+/.test(line);
        if (bullet && !list) { out += '<ul>'; list = true; }
        if (!bullet && list) { out += '</ul>'; list = false; }
        out += bullet ? '<li>' + line.replace(/^[-*•]\s+/, '') + '</li>' : '<p>' + line + '</p>';
      });
      return out + (list ? '</ul>' : '');
    }

    function render(m, scroll) {
      var el = doc.createElement('div');
      el.className = 'chat-msg ' + (m.role === 'user' ? 'chat-msg-user' : 'chat-msg-bot') + (m.error ? ' chat-msg-error' : '');
      if (m.role === 'user') el.textContent = m.text; else el.innerHTML = formatReply(m.text);
      log.appendChild(el);
      if (m.action === 'book_call' || m.action === 'send_message') {
        var tpl = doc.getElementById(m.action === 'book_call' ? 'chat-action-book' : 'chat-action-message');
        var wrap = doc.createElement('div');
        wrap.className = 'chat-actions';
        wrap.appendChild(tpl.content.cloneNode(true));
        log.appendChild(wrap);
      }
      if (scroll !== false) log.scrollTop = log.scrollHeight;
    }

    function setBusy(on) {
      busy = on;
      sendBtn.disabled = on;
      chatForm.setAttribute('aria-busy', on ? 'true' : 'false');
      var t = doc.getElementById('chat-typing');
      if (on && !t) {
        t = doc.createElement('div');
        t.id = 'chat-typing';
        t.className = 'chat-msg chat-msg-bot chat-typing';
        t.setAttribute('aria-label', 'Assistant is typing');
        t.innerHTML = '<span></span><span></span><span></span>';
        log.appendChild(t);
        log.scrollTop = log.scrollHeight;
      } else if (!on && t) {
        t.remove();
      }
    }

    function limitCheck() {
      var done = history.length >= MAX_TURNS - 1;
      input.disabled = done;
      sendBtn.disabled = done || busy;
      input.placeholder = done ? 'Let\'s continue on a call' : 'Ask a question…';
      return done;
    }

    function addShown(m) { shown.push(m); render(m); save(); }

    function ask(text) {
      text = (text || '').trim();
      if (!text || busy || limitCheck()) return;
      if (suggestions) suggestions.hidden = true;
      if (window.tmEvent) window.tmEvent('chat_message', history.length === 0 ? 'first' : 'more');
      history.push({ role: 'user', content: text });
      addShown({ role: 'user', text: text });
      input.value = ''; autosize();
      setBusy(true);
      fetch(CHAT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history })
      }).then(function (res) {
        return res.json().catch(function () { return {}; });
      }).then(function (data) {
        setBusy(false);
        if (data && data.ok && data.reply) {
          history.push({ role: 'assistant', content: data.reply });
          addShown({ role: 'assistant', text: data.reply, action: data.next_step });
        } else {
          history.pop(); // keep the server-side conversation valid for a retry
          addShown({
            role: 'assistant', error: true, action: 'book_call',
            text: (data && data.reply) || 'Something went wrong. Please try again, or book a call with Touseef.'
          });
        }
        limitCheck();
        save();
      }).catch(function () {
        setBusy(false);
        history.pop();
        addShown({ role: 'assistant', error: true, action: 'book_call', text: 'I couldn\'t reach the server. Please check your connection, or book a call with Touseef.' });
      });
    }

    function autosize() {
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 140) + 'px';
    }

    var mqPhone = window.matchMedia('(max-width: 639px)');
    function openChat() {
      if (window.tmEvent) window.tmEvent('chat_open');
      panel.hidden = false;
      launcher.hidden = true;
      launcher.setAttribute('aria-expanded', 'true');
      if (mqPhone.matches) body.classList.add('chat-locked');
      log.scrollTop = log.scrollHeight;
      if (!input.disabled) input.focus({ preventScroll: true });
    }
    function closeChat(restoreFocus) {
      panel.hidden = true;
      launcher.hidden = false;
      launcher.setAttribute('aria-expanded', 'false');
      body.classList.remove('chat-locked');
      if (restoreFocus !== false) launcher.focus();
    }

    launcher.addEventListener('click', openChat);
    closeBtn.addEventListener('click', function () { closeChat(); });
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !(modal && modal.open)) { e.preventDefault(); closeChat(); }
    });
    chatForm.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
    input.addEventListener('input', autosize);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
    });
    if (suggestions) {
      suggestions.addEventListener('click', function (e) {
        var chip = e.target.closest('.chat-chip');
        if (chip) ask(chip.textContent);
      });
    }
    // "Send a message" hands off to the contact form: close the chat, let the anchor scroll.
    panel.addEventListener('click', function (e) {
      if (e.target.closest('.chat-to-contact')) closeChat(false);
    });

    function deferUntilPastHero() {
      var heroCta = doc.querySelector('.hero-cta');
      if (!heroCta || !('IntersectionObserver' in window)) return;
      launcher.classList.add('is-deferred');
      new IntersectionObserver(function (entries) {
        launcher.classList.toggle('is-deferred', entries[0].isIntersecting);
      }).observe(heroCta);
    }

    function reveal() {
      fetch(CHAT_URL, { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.enabled) return;
          deferUntilPastHero();
          chat.hidden = false;
          restore();
        })
        .catch(function () {});
    }
    if ('requestIdleCallback' in window) requestIdleCallback(reveal, { timeout: 2500 });
    else setTimeout(reveal, 1200);
  }
})();
