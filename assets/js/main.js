/* Srikrishna P — Portfolio V2.1 interactions.
   Progressive enhancement: every section stays readable without JS. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var fineQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduce = reduceQuery.matches;
  var fine = fineQuery.matches;

  var header = document.querySelector('.site-header');
  var progress = document.getElementById('scroll-progress');
  var toggle = document.getElementById('nav-toggle');
  var nav = document.getElementById('site-nav');
  var hero = document.querySelector('.hero');
  var statement = document.querySelector('[data-words]');
  var pole = document.querySelector('.work-pole');
  var poleItems = pole ? Array.prototype.slice.call(pole.querySelectorAll('.pole-item')) : [];
  var poleNodes = pole ? Array.prototype.slice.call(pole.querySelectorAll('.pole-nodes li')) : [];
  var poleCounter = document.getElementById('work-current');
  var poleCursor = document.getElementById('pole-cursor');
  var poleFill = document.getElementById('pole-fill');
  var wipe = document.getElementById('page-wipe');
  var preloader = document.getElementById('preloader');
  var countEl = document.getElementById('preloader-count');

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  /* ---------- Theme (light default, dark opt-in, persisted) ---------- */
  var THEME_KEY = 'sp-theme';
  var themeToggle = document.getElementById('theme-toggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme, animate) {
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');

    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#070708' : '#F2EFE7');
    if (themeToggle) {
      var next = theme === 'dark' ? 'light' : 'dark';
      var label = 'Switch to ' + next + ' theme';
      themeToggle.setAttribute('aria-label', label);
      themeToggle.setAttribute('title', label);
    }
    if (animate) {
      root.classList.add('theme-switching');
      window.setTimeout(function () { root.classList.remove('theme-switching'); }, 420);
    }
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } }));
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* storage blocked */ }
    });
  }
  applyTheme(currentTheme(), false);

  /* ---------- Preloader ---------- */
  var preloaderDone = false;

  function finishPreloader() {
    if (preloaderDone) return;
    preloaderDone = true;
    root.classList.add('is-loaded');
    /* After the title slide-up has finished, unmask the lines so individual
       words can lift/rotate on hover without being clipped. */
    window.setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll('h1[data-wordplay]'), function (el) {
        el.classList.add('is-settled');
      });
    }, reduce ? 0 : 1500);
    if (preloader) {
      preloader.classList.add('is-done');
      window.setTimeout(function () { preloader.style.display = 'none'; }, reduce ? 0 : 900);
    }
    window.setTimeout(startReveals, reduce ? 0 : 200);
  }

  /* ---------- Mobile nav ---------- */
  function closeNav() {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Menu — open navigation');
    toggle.textContent = 'Menu';
    if (header) header.classList.remove('is-hidden');
  }

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Menu — close navigation' : 'Menu — open navigation');
      toggle.textContent = open ? 'Close' : 'Menu';
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.nav-link')) closeNav();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        closeNav();
        toggle.focus();
      }
    });
  }

  /* ---------- Share: native share sheet when available, else copy the page link ---------- */
  var shareBtn = document.getElementById('share-btn');
  var shareToast = document.getElementById('share-toast');
  var shareTimer = 0;

  function showShareToast(msg) {
    if (!shareToast) return;
    shareToast.textContent = msg;
    shareToast.classList.add('is-on');
    window.clearTimeout(shareTimer);
    shareTimer = window.setTimeout(function () { shareToast.classList.remove('is-on'); }, 2400);
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyShareLink(url, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(legacyCopy(url)); });
    } else {
      done(legacyCopy(url));
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var url = window.location.origin + window.location.pathname;
      var text = 'Srikrishna P — embedded systems & IoT portfolio';
      var report = function (ok) { showShareToast(ok ? 'Link copied' : 'Could not copy link'); };
      if (navigator.share) {
        navigator.share({ title: document.title, text: text, url: url }).catch(function (err) {
          if (err && err.name === 'AbortError') return; // user closed the native share sheet
          copyShareLink(url, report);
        });
      } else {
        copyShareLink(url, report);
      }
    });
  }

  /* ---------- Contact form: AJAX submit to Formspree ----------
     Progressive enhancement: the form's action/method still deliver a native POST
     if fetch is unavailable or this script fails; with JS the response is JSON
     (Accept: application/json) and errors/success are shown inline. */
  var contactForm = document.getElementById('contact-form');
  if (contactForm) {
    var contactStatus = document.getElementById('contact-status');
    var contactSubmit = document.getElementById('contact-submit');
    var contactSubmitLabel = contactSubmit ? contactSubmit.querySelector('.form-submit-label') : null;
    var contactBusy = false;
    var CONTACT_EMAIL = 'hello@srikrishna.dev';

    var setContactStatus = function (kind, text) {
      if (!contactStatus) return;
      contactStatus.textContent = text || '';
      contactStatus.className = 'form-status' + (text ? ' is-on is-' + kind : '');
    };

    var clearContactErrors = function () {
      var slots = contactForm.querySelectorAll('.field-error');
      for (var i = 0; i < slots.length; i++) slots[i].textContent = '';
      var flagged = contactForm.querySelectorAll('[aria-invalid="true"]');
      for (var j = 0; j < flagged.length; j++) flagged[j].removeAttribute('aria-invalid');
    };

    var markFieldError = function (field, message) {
      var slot = contactForm.querySelector('.field-error[data-error-for="' + field + '"]');
      if (!slot) return false;
      var input = contactForm.querySelector('[name="' + field + '"]');
      var label = input && input.id ? contactForm.querySelector('label[for="' + input.id + '"]') : null;
      var text = String(message || 'Please check this field.');
      if (label && /^[a-z]/.test(text)) text = label.textContent.replace(/\s+/g, ' ').trim() + ' ' + text;
      slot.textContent = text;
      if (input) input.setAttribute('aria-invalid', 'true');
      return true;
    };

    contactForm.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.name || t.getAttribute('aria-invalid') !== 'true') return;
      t.removeAttribute('aria-invalid');
      var slot = contactForm.querySelector('.field-error[data-error-for="' + t.name + '"]');
      if (slot) slot.textContent = '';
    });

    contactForm.addEventListener('submit', function (e) {
      if (!window.fetch || !window.FormData) return; // let the native POST through
      e.preventDefault();
      if (contactBusy) return;
      contactBusy = true;
      clearContactErrors();
      setContactStatus('', '');
      contactForm.setAttribute('aria-busy', 'true');
      if (contactSubmit) contactSubmit.disabled = true;
      if (contactSubmitLabel) contactSubmitLabel.textContent = 'Sending…';

      var nameInput = contactForm.querySelector('[name="name"]');
      var emailInput = contactForm.querySelector('[name="email"]');
      var senderName = nameInput ? nameInput.value.trim() : '';
      var senderEmail = emailInput ? emailInput.value.trim() : '';

      var finish = function () {
        contactBusy = false;
        contactForm.removeAttribute('aria-busy');
        if (contactSubmit) contactSubmit.disabled = false;
        if (contactSubmitLabel) contactSubmitLabel.textContent = 'Send message';
      };

      var failNetwork = function () {
        finish();
        setContactStatus('error', 'Could not send right now. Check your connection and try again, or email ' + CONTACT_EMAIL + ' directly.');
      };

      fetch(contactForm.getAttribute('action'), {
        method: 'POST',
        body: new FormData(contactForm),
        headers: { 'Accept': 'application/json' }
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok) {
            finish();
            contactForm.reset();
            clearContactErrors();
            setContactStatus('success', 'Message sent. Thanks' + (senderName ? ', ' + senderName : '') +
              ' — I will reply to ' + (senderEmail || 'your email') + ' soon.');
            return;
          }
          var fieldCount = 0;
          var other = [];
          var errors = data && data.errors;
          if (errors && errors.length) {
            for (var k = 0; k < errors.length; k++) {
              var err = errors[k] || {};
              var msg = err.message || '';
              if (err.field && markFieldError(err.field, msg)) fieldCount++;
              else if (msg) other.push(msg);
            }
          }
          finish();
          if (fieldCount) {
            setContactStatus('error', 'Please fix the highlighted field' + (fieldCount > 1 ? 's' : '') +
              ' and try again. Or email ' + CONTACT_EMAIL + ' directly.');
          } else {
            var detail = other.length ? other.join(' ') : (res.status === 429 ? 'Too many messages right now.' : 'The message could not be sent.');
            if (!/[.!?]$/.test(detail)) detail += '.';
            setContactStatus('error', detail + ' You can also email ' + CONTACT_EMAIL + ' directly.');
          }
        });
      }).catch(failNetwork);
    });
  }

  /* ---------- Statement: word-by-word scroll scrub ---------- */
  var wordSpans = [];
  if (statement) {
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.nodeValue.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
              return;
            }
            var span = document.createElement('span');
            span.className = 'w';
            span.textContent = part;
            frag.appendChild(span);
            wordSpans.push(span);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1) {
          split(child);
        }
      });
    })(statement);
  }

  /* Split into a read step and a write step so onScroll can batch every layout
     read before it touches the DOM. */
  function statementCount() {
    if (!statement || !wordSpans.length) return -1;
    if (reduce) return wordSpans.length;
    var rect = statement.getBoundingClientRect();
    var vh = window.innerHeight || 1;
    var startLine = vh * 0.82;
    var endLine = vh * 0.28;
    var p = clamp01((startLine - rect.top) / Math.max(1, (startLine - endLine) + rect.height));
    return Math.round(p * wordSpans.length);
  }

  function applyStatement(count) {
    if (count < 0) return;
    for (var i = 0; i < wordSpans.length; i++) {
      wordSpans[i].classList.toggle('on', i < count);
    }
  }

  /* ---------- Wordplay: wrap title + lead words so each one can lift on hover/touch ---------- */
  var wordplay = Array.prototype.slice.call(document.querySelectorAll('[data-wordplay]'));
  wordplay.forEach(function (el) {
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.nodeValue.split(/(\s+)/);
          if (!parts.some(function (part) { return part && !/^\s+$/.test(part); })) return;
          var frag = document.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
              return;
            }
            var word = document.createElement('span');
            word.className = 'pw';
            word.textContent = part;
            frag.appendChild(word);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && !child.classList.contains('pw') && !child.classList.contains('sr-only')) {
          split(child);
        }
      });
    })(el);
  });

  if (wordplay.length) {
    var litWord = null;
    var litTimer = 0;
    document.addEventListener('pointerdown', function (e) {
      var word = e.target && e.target.closest ? e.target.closest('[data-wordplay] .pw') : null;
      if (!word) return;
      if (litWord) litWord.classList.remove('is-lit');
      litWord = word;
      word.classList.add('is-lit');
      window.clearTimeout(litTimer);
      litTimer = window.setTimeout(function () {
        word.classList.remove('is-lit');
        if (litWord === word) litWord = null;
      }, 750);
    }, { passive: true });
  }

  /* ---------- Work pole: a central vertical axis, copy left, dot component right.
     Scrolling rotates each project around the pole into the next one; the
     marker slides down the axis in proportion to the project index.
     A short exponential follow keeps the motion fluid even when the wheel
     delivers scroll in coarse steps. ---------- */
  var POLE_COUNT = poleItems.length;
  var POLE_STEP = 0.76;   // viewport heights of scroll per project
  var POLE_DWELL = 0.62;  // share of each step the project rests before rotating
  var POLE_ROT = 72;      // max rotation around the pole, degrees
  var POLE_EASE = 12;     // follow rate per second (higher = snappier)
  var poleAxis = pole ? pole.querySelector('.pole-axis') : null;
  var poleLive = false;
  var poleTop = 0;
  var poleSpan = 0;
  var poleAxisH = 0;
  var poleTarget = 0;
  var poleCurrent = 0;
  var poleRaf = 0;
  var poleLastTime = 0;
  var poleLastKey = '';

  function poleEnabled() {
    return !!(pole && POLE_COUNT > 1 && !reduce && window.innerWidth > 860);
  }

  function resetPole() {
    for (var i = 0; i < POLE_COUNT; i++) {
      var el = poleItems[i];
      el.style.transform = '';
      el.style.opacity = '';
      el.style.visibility = '';
      el.style.zIndex = '';
      el.removeAttribute('aria-hidden');
    }
    if (poleCursor) poleCursor.style.transform = '';
    if (poleFill) poleFill.style.transform = '';
    for (var n = 0; n < poleNodes.length; n++) poleNodes[n].classList.toggle('is-on', n === 0);
  }

  function readPoleState(p) {
    var pos = p * POLE_COUNT;
    var idx = Math.floor(pos);
    if (idx > POLE_COUNT - 1) idx = POLE_COUNT - 1;
    var u = Math.min(1, Math.max(0, pos - idx));
    var t = 0;
    if (idx < POLE_COUNT - 1 && u > POLE_DWELL) {
      t = (u - POLE_DWELL) / (1 - POLE_DWELL);
      t = t * t * (3 - 2 * t);
    }
    var activeIdx = (idx < POLE_COUNT - 1 && t > 0.5) ? idx + 1 : idx;
    var frac = Math.min(1, (idx + t) / (POLE_COUNT - 1));
    return { idx: idx, t: t, activeIdx: activeIdx, frac: frac };
  }

  function paintPole(st) {
    var idx = st.idx, t = st.t, hasNext = idx < POLE_COUNT - 1;
    var key = idx + '|' + t.toFixed(4) + '|' + st.activeIdx + '|' + st.frac.toFixed(4);
    if (key === poleLastKey) return;
    poleLastKey = key;

    var i, el, angle, op, shift;
    for (i = 0; i < POLE_COUNT; i++) {
      el = poleItems[i];
      if (i === idx) {
        angle = hasNext ? -POLE_ROT * t : 0;
        op = hasNext ? Math.pow(Math.max(0, 1 - t * 2.05), 1.35) : 1;
        shift = hasNext ? -t * 44 : 0;
        el.style.transform = 'translate3d(' + shift.toFixed(1) + 'px,0,0) rotateY(' + angle.toFixed(2) + 'deg)';
        el.style.opacity = op.toFixed(3);
        el.style.visibility = op > 0.015 ? 'visible' : 'hidden';
        el.style.zIndex = '2';
        if (op > 0.015) el.removeAttribute('aria-hidden');
        else el.setAttribute('aria-hidden', 'true');
      } else if (hasNext && i === idx + 1) {
        angle = POLE_ROT * (1 - t);
        op = Math.pow(Math.max(0, (t - 0.28) / 0.72), 1.3);
        shift = (1 - t) * 44;
        el.style.transform = 'translate3d(' + shift.toFixed(1) + 'px,0,0) rotateY(' + angle.toFixed(2) + 'deg)';
        el.style.opacity = op.toFixed(3);
        el.style.visibility = op > 0.015 ? 'visible' : 'hidden';
        el.style.zIndex = '3';
        if (op > 0.015) el.removeAttribute('aria-hidden');
        else el.setAttribute('aria-hidden', 'true');
      } else if (el.style.visibility !== 'hidden') {
        el.style.visibility = 'hidden';
        el.style.opacity = '0';
        el.setAttribute('aria-hidden', 'true');
      }
    }

    if (poleCursor) {
      poleCursor.style.transform = 'translate3d(0,' + (st.frac * poleAxisH).toFixed(2) + 'px,0)';
    }
    if (poleFill) {
      poleFill.style.transform = 'scaleY(' + st.frac.toFixed(4) + ')';
    }
    for (i = 0; i < poleNodes.length; i++) {
      poleNodes[i].classList.toggle('is-on', i <= st.activeIdx);
    }
    if (poleCounter) {
      var num = st.activeIdx + 1;
      poleCounter.textContent = (num < 10 ? '0' : '') + num;
    }
  }

  function poleTick(now) {
    poleRaf = 0;
    if (!poleLive) return;
    var dt = poleLastTime ? Math.min(0.05, Math.max(0.001, (now - poleLastTime) / 1000)) : 0.016;
    poleLastTime = now;
    var diff = poleTarget - poleCurrent;
    if (Math.abs(diff) < 0.00012) {
      poleCurrent = poleTarget;
      poleLastTime = 0;
      paintPole(readPoleState(poleCurrent));
      return;
    }
    poleCurrent += diff * (1 - Math.exp(-POLE_EASE * dt));
    paintPole(readPoleState(poleCurrent));
    poleRaf = window.requestAnimationFrame(poleTick);
  }

  function requestPoleFrame() {
    if (poleRaf || !poleLive) return;
    poleRaf = window.requestAnimationFrame(poleTick);
  }

  function updatePole(y) {
    if (!poleLive) return;
    var p = poleSpan > 0 ? clamp01((y - poleTop) / poleSpan) : 0;
    poleTarget = p;
    if (reduce) {
      poleCurrent = p;
      paintPole(readPoleState(p));
      return;
    }
    requestPoleFrame();
  }

  function layoutPole() {
    if (!pole) return;
    poleLive = poleEnabled();
    pole.classList.toggle('is-live', poleLive);
    poleLastKey = '';
    if (poleRaf) {
      window.cancelAnimationFrame(poleRaf);
      poleRaf = 0;
    }
    poleLastTime = 0;
    if (!poleLive) {
      pole.style.height = '';
      resetPole();
      return;
    }
    // Read geometry before writing the height so the browser lays out once, not twice.
    var vh = window.innerHeight || 1;
    var y = window.scrollY || window.pageYOffset || 0;
    var rect = pole.getBoundingClientRect();
    var axisH = poleAxis ? poleAxis.clientHeight : 0;
    poleSpan = Math.round(vh * POLE_STEP) * POLE_COUNT;
    poleTop = rect.top + y;
    poleAxisH = axisH;
    pole.style.height = Math.round(vh + poleSpan) + 'px';
    var p = poleSpan > 0 ? clamp01((y - poleTop) / poleSpan) : 0;
    poleTarget = p;
    poleCurrent = p;
    paintPole(readPoleState(p));
  }

  /* ---------- Scroll handling ---------- */
  var lastY = window.scrollY || window.pageYOffset || 0;
  var ticking = false;

  function onScroll() {
    ticking = false;

    /* Reads first: scroll offsets, document height and statement geometry. */
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight || 1;
    var max = document.documentElement.scrollHeight - vh;
    var stCount = statementCount();

    /* Writes second: progress bar, header state, hero variable, statement words, pole target. */
    if (progress) {
      progress.style.width = (max > 0 ? clamp01(y / max) * 100 : 0).toFixed(2) + '%';
    }

    if (header) {
      header.classList.toggle('is-scrolled', y > 24);
      var navOpen = nav && nav.classList.contains('is-open');
      if (!navOpen) {
        if (y > lastY + 8 && y > 460) header.classList.add('is-hidden');
        else if (y < lastY - 8 || y <= 140) header.classList.remove('is-hidden');
      }
    }

    if (hero && !reduce) {
      hero.style.setProperty('--hero-p', clamp01(y / vh).toFixed(3));
    }

    lastY = y;
    applyStatement(stCount);
    updatePole(y);
  }

  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(onScroll);
  }, { passive: true });

  /* ---------- Reveals + counters ---------- */
  var revealsStarted = false;

  function startReveals() {
    if (revealsStarted) return;
    revealsStarted = true;
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  if (counters.length && !reduce && 'IntersectionObserver' in window) {
    var counterIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        counterIO.unobserve(el);
        var target = parseInt(el.getAttribute('data-count'), 10) || 0;
        var t0 = 0;
        function step(now) {
          if (!t0) t0 = now;
          var p = Math.min((now - t0) / 1200, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          var n = Math.round(eased * target);
          el.textContent = (n < 10 ? '0' : '') + n;
          if (p < 1) window.requestAnimationFrame(step);
        }
        el.textContent = '00';
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { counterIO.observe(c); });
  }

  /* ---------- Magnetic buttons ---------- */
  function magnetize(el, strength) {
    var timer = 0;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      var x = e.clientX - (r.left + r.width / 2);
      var y = e.clientY - (r.top + r.height / 2);
      el.style.transition = 'transform 0.16s ease-out';
      el.style.transform = 'translate3d(' + (x * strength).toFixed(1) + 'px,' + (y * strength).toFixed(1) + 'px,0)';
    });
    el.addEventListener('pointerleave', function () {
      el.style.transition = 'transform 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)';
      el.style.transform = '';
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { el.style.transition = ''; }, 640);
    });
  }

  if (!reduce && fine) {
    Array.prototype.slice.call(document.querySelectorAll('[data-magnetic]')).forEach(function (el) {
      magnetize(el, parseFloat(el.getAttribute('data-magnetic')) || 0.25);
    });
  }

  /* ---------- Page wipe transitions ---------- */
  if (wipe && !reduce) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest ? e.target.closest('a') : null;
      if (!link) return;
      var href = link.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || link.target === '_blank' || link.hasAttribute('download')) return;
      if (href.indexOf('mailto:') === 0 || href.indexOf('tel:') === 0 || href.indexOf('http') === 0) return;

      var url;
      try { url = new URL(link.href, window.location.href); } catch (err) { return; }
      if (url.origin !== window.location.origin) return;
      // Same page (e.g. Projects while on Projects): let the browser handle the hash/scroll.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      e.preventDefault();
      wipe.classList.add('is-wiping');
      window.setTimeout(function () { window.location.href = url.href; }, 430);
    }, false);
  }

  window.addEventListener('pageshow', function (event) {
    if (wipe) wipe.classList.remove('is-wiping');
    if (event.persisted) {
      finishPreloader();
      layoutPole();
      window.requestAnimationFrame(onScroll);
    }
  });

  /* ---------- Footer wordmark: fit "Srikrishna P" exactly to the container width ---------- */
  var footerName = document.querySelector('.footer-name span');
  function fitFooterName() {
    if (!footerName) return;
    var box = footerName.parentElement;
    var avail = box ? box.clientWidth : 0;
    if (!avail) return;
    footerName.style.fontSize = '';
    var base = parseFloat(window.getComputedStyle(footerName).fontSize);
    var natural = footerName.getBoundingClientRect().width;
    if (!base || !natural) return;
    footerName.style.fontSize = (Math.floor(avail * base / natural * 10) / 10) + 'px';
  }

  /* ---------- IST clock: small live Indian Standard Time readout in the footer ---------- */
  var istClock = document.getElementById('ist-clock');
  if (istClock) {
    var istFmt = null;
    try {
      istFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    } catch (err) { istFmt = null; }
    if (istFmt) {
      var tickIst = function () {
        var now = new Date();
        istClock.textContent = istFmt.format(now) + ' IST';
        istClock.setAttribute('datetime', now.toISOString());
      };
      tickIst();
      window.setInterval(tickIst, 15000);
    }
  }

  /* ---------- Resize / fonts / reduced-motion change / init ---------- */
  var resizePending = false;
  window.addEventListener('resize', function () {
    if (resizePending) return;
    resizePending = true;
    window.requestAnimationFrame(function () {
      resizePending = false;
      fitFooterName();
      layoutPole();
      onScroll();
    });
  }, { passive: true });

  if (reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', function (e) {
      reduce = e.matches;
      layoutPole();
      onScroll();
    });
  }

  /* Active nav state is set in the markup (is-active + aria-current); only the year needs scripting here. */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  fitFooterName();
  layoutPole();
  window.requestAnimationFrame(onScroll);

  window.addEventListener('load', function () {
    fitFooterName();
    layoutPole();
    window.requestAnimationFrame(onScroll);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      fitFooterName();
      layoutPole();
      onScroll();
    });
  }

  /* The overlay is a first-impression device: show it once per session, and never
     when the page ships without it (about.html has no intro overlay). */
  var preloaderSeen = false;
  try { preloaderSeen = sessionStorage.getItem('sp-pre') === '1'; } catch (err) { /* storage blocked */ }

  if (!preloader || reduce || preloaderSeen) {
    if (preloader && preloaderSeen) preloader.style.display = 'none';
    finishPreloader();
  } else {
    try { sessionStorage.setItem('sp-pre', '1'); } catch (err) { /* storage blocked */ }
    var started = 0;
    function countStep(now) {
      if (!started) started = now;
      var p = Math.min((now - started) / 850, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var n = Math.round(eased * 100);
      if (countEl) countEl.textContent = (n < 10 ? '0' : '') + n;
      if (p < 1) window.requestAnimationFrame(countStep);
      else window.setTimeout(finishPreloader, 140);
    }
    window.requestAnimationFrame(countStep);
    window.setTimeout(finishPreloader, 3000);
  }
})();
