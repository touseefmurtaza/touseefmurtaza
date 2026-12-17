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
     - Booking buttons (.js-calendly) open Calendly's popup so visitors book
       without leaving the site. Their href is the real booking URL (with UTM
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
    return !!(window.Calendly && typeof window.Calendly.initPopupWidget === 'function');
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
  // Embed options: show the calendar straight away (visitors already know who
  // they're booking with) and keep Calendly's own cookie banner for EU visitors.
  // Theme colours apply on paid Calendly plans and are ignored otherwise.
  function embedUrl(href) {
    var dark = html.getAttribute('data-theme') === 'dark';
    var theme = dark
      ? '&background_color=14141c&text_color=f4f4f6&primary_color=818cf8'
      : '&primary_color=4f46e5';
    return href + (href.indexOf('?') === -1 ? '?' : '&') +
      'hide_event_type_details=1&hide_landing_page_details=1' + theme;
  }

  function warm(e) {
    if (e.target.closest && e.target.closest('.js-calendly')) loadCalendly();
  }
  doc.addEventListener('pointerover', warm, { passive: true });
  doc.addEventListener('touchstart', warm, { passive: true });
  doc.addEventListener('focusin', warm);

  doc.addEventListener('click', function (e) {
    var trigger = e.target.closest('.js-calendly');
    if (!trigger) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = trigger.getAttribute('href');
    if (!href) return;
    loadCalendly();
    if (calState === 'failed') return; // blocked: let the link open normally

    e.preventDefault();
    if (calState === 'ready') { window.Calendly.initPopupWidget({ url: embedUrl(href) }); return; }

    // Still loading: show progress, then open the popup, or fall back after 4s.
    if (trigger.classList.contains('is-loading')) return;
    trigger.classList.add('is-loading');
    trigger.setAttribute('aria-busy', 'true');
    var done = false;
    function finish() {
      trigger.classList.remove('is-loading');
      trigger.removeAttribute('aria-busy');
    }
    var timer = setTimeout(function () {
      if (done) return; done = true; finish();
      window.location.assign(href);
    }, 4000);
    onCalendly(function (ok) {
      if (done) return; done = true; clearTimeout(timer); finish();
      if (ok) window.Calendly.initPopupWidget({ url: embedUrl(href) });
      else window.location.assign(href);
    });
  });

  // Inline calendar in Contact: load as the section approaches the viewport.
  var bookingEmbed = doc.getElementById('booking-embed');
  function mountInline() {
    loadCalendly();
    onCalendly(function (ok) {
      if (!ok) { bookingEmbed.classList.add('is-failed'); return; }
      if (bookingEmbed.classList.contains('is-ready')) return;
      window.Calendly.initInlineWidget({
        url: embedUrl(bookingEmbed.getAttribute('data-url').replace(/&amp;/g, '&')),
        parentElement: bookingEmbed,
        resize: true
      });
      bookingEmbed.classList.add('is-ready');
    });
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
})();
