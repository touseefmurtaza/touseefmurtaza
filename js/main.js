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
      themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      themeToggle.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
    }
  }

  if (themeToggle) {
    setTheme(html.getAttribute('data-theme') || 'dark');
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
    menu.setAttribute('aria-hidden', 'false');
    menuToggle.setAttribute('aria-expanded', 'true');
    body.classList.add('is-locked');
    var f = focusables(menu);
    if (f.length) f[0].focus();
    doc.addEventListener('keydown', onMenuKey);
  }

  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    menu.setAttribute('aria-hidden', 'true');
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
  var mqDesktop = window.matchMedia('(min-width: 900px)');
  function onMq(e) { if (e.matches) closeMenu(); }
  if (mqDesktop.addEventListener) mqDesktop.addEventListener('change', onMq);
  else if (mqDesktop.addListener) mqDesktop.addListener(onMq);

  /* -----------------------------
     Calendly popup
     - Click any .js-calendly link to open Calendly's popup widget.
     - The link's href is the source of truth (works for SEO, no-JS, and right-click).
     - Modifier-key clicks (Cmd / Ctrl / Shift / Alt) and middle / right clicks
       fall through to native browser behaviour so power users can still open in
       a new tab.
     - If the widget script hasn't finished loading yet, poll briefly before
       falling back to a new tab — first-paint clicks should still get the modal.
  ------------------------------ */
  function calendlyReady() {
    return !!(window.Calendly && typeof window.Calendly.initPopupWidget === 'function');
  }

  doc.addEventListener('click', function (e) {
    var trigger = e.target.closest('.js-calendly');
    if (!trigger) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var url = trigger.getAttribute('href');
    if (!url) return;
    e.preventDefault();

    if (calendlyReady()) {
      window.Calendly.initPopupWidget({ url: url });
      return;
    }

    // Script still loading — poll up to ~2s, then fall back to a new tab.
    var attempts = 0;
    var poll = setInterval(function () {
      attempts++;
      if (calendlyReady()) {
        clearInterval(poll);
        window.Calendly.initPopupWidget({ url: url });
      } else if (attempts > 20) {
        clearInterval(poll);
        window.open(url, '_blank', 'noopener');
      }
    }, 100);
  });

  /* -----------------------------
     Smooth scroll with header offset
     - CSS handles scroll-padding-top, but we add this to:
       * use smooth behaviour where supported
       * close the menu before scrolling
       * preserve active nav highlight without jumpiness
  ------------------------------ */
  function getHeaderOffset() {
    var hdr = doc.getElementById('site-header');
    return hdr ? hdr.getBoundingClientRect().height : 0;
  }

  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href === '#' || href.charAt(0) !== '#') return;

    var id = href.slice(1);
    if (!id) {
      // "#top" links to top
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      history.pushState(null, '', '#top');
      return;
    }
    var target = doc.getElementById(id);
    if (!target) return;
    e.preventDefault();
    var top = target.getBoundingClientRect().top + window.pageYOffset - getHeaderOffset() - 12;
    window.scrollTo({ top: top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    history.pushState(null, '', '#' + id);
    // Move focus to the target heading for screen readers (without scrolling again)
    var focusTarget = target.querySelector('h1, h2, h3') || target;
    focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
  });

  /* -----------------------------
     Intersection Observer reveals
  ------------------------------ */
  if (!('IntersectionObserver' in window)) {
    // No IO: drop the .js class so reveal opacity-0 styles don't apply.
    html.classList.remove('js');
  } else if (!prefersReducedMotion) {
    // Selector matches the CSS rule under html.js — keep them in sync.
    var revealEls = doc.querySelectorAll(
      '.section-head, .hero-inner > *, .card, .approach-step, .chip-lg, .about-photo, .about-copy > *'
    );

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    revealEls.forEach(function (el) { io.observe(el); });
  }
  // If prefers-reduced-motion: reduce, the CSS @media query short-circuits the
  // reveal rule entirely — elements remain visible without any fade-up.

  /* -----------------------------
     Active section highlight in primary nav
  ------------------------------ */
  if ('IntersectionObserver' in window) {
    var sections = ['about', 'services', 'work', 'approach', 'contact']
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
      var link = bySection[id];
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
        message: msgEl.value.trim(),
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
