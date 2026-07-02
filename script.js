/* ==========================================================================
   FABLE — Two Beasts, One Fire
   script.js

   Three independent modules:
   1. Ember particle canvas   — ambient background atmosphere
   2. Story scroll-reveal     — fades in the three story-part rows
   3. Copy-to-clipboard       — the three "Copy Contract" buttons + toast
   ========================================================================== */

/* --------------------------------------------------------------------------
   1. Ember particle canvas
   -------------------------------------------------------------------------- */
(function emberField() {
  var canvas = document.getElementById('embers');
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext('2d');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Fire palette, pulled from the CSS custom properties so the canvas
  // always matches the design tokens even if the palette shifts later.
  var rootStyle = getComputedStyle(document.documentElement);
  var HEX = {
    fire100: (rootStyle.getPropertyValue('--fire-100') || '#fff4d6').trim(),
    fire300: (rootStyle.getPropertyValue('--fire-300') || '#ffd479').trim(),
    fire500: (rootStyle.getPropertyValue('--fire-500') || '#ffb830').trim(),
    fire700: (rootStyle.getPropertyValue('--fire-700') || '#ff7a1a').trim()
  };

  function hexToRgb(hex) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return m
      ? { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) }
      : { r: 255, g: 180, b: 60 };
  }

  var PALETTE = [HEX.fire100, HEX.fire300, HEX.fire500, HEX.fire700].map(hexToRgb);

  var width = 0, height = 0, dpr = 1;
  var particles = [];
  var rafId = null;
  var lastTime = 0;

  function rand(min, max) { return Math.random() * (max - min) + min; }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function particleCount() {
    var area = width * height;
    return Math.max(24, Math.min(70, Math.round(area / 24000)));
  }

  function spawn(fromBottom) {
    return {
      x: rand(0, width),
      y: fromBottom ? height + rand(0, 40) : rand(0, height),
      r: rand(1, 2.6),
      speed: rand(12, 30),
      swayAmp: rand(6, 22),
      swaySpeed: rand(0.3, 0.9),
      phase: rand(0, Math.PI * 2),
      flickerSpeed: rand(0.6, 1.8),
      baseAlpha: rand(0.3, 0.85),
      rgb: pick(PALETTE)
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initParticles() {
    var count = particleCount();
    particles = new Array(count);
    for (var i = 0; i < count; i++) particles[i] = spawn(false);
  }

  // Fade embers near the very top and very bottom of the screen so they
  // drift into existence and dissolve, rather than popping in/out.
  function edgeFade(y) {
    var bottomFade = Math.min(1, Math.max(0, (height - y) / 120));
    var topFade = Math.min(1, Math.max(0, y / 90));
    return Math.min(bottomFade, topFade);
  }

  function drawFrame(t) {
    ctx.clearRect(0, 0, width, height);

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var x = p.x + Math.sin(t / 1000 * p.swaySpeed + p.phase) * p.swayAmp;
      var flicker = 0.65 + Math.sin(t / 1000 * p.flickerSpeed + p.phase) * 0.35;
      var alpha = p.baseAlpha * flicker * edgeFade(p.y);

      if (alpha > 0.01) {
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + p.rgb.r + ',' + p.rgb.g + ',' + p.rgb.b + ',' + alpha.toFixed(3) + ')';
        ctx.shadowColor = 'rgba(' + p.rgb.r + ',' + p.rgb.g + ',' + p.rgb.b + ',0.9)';
        ctx.shadowBlur = p.r * 5;
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function step(t) {
    if (!lastTime) lastTime = t;
    var dt = Math.min((t - lastTime) / 1000, 0.05);
    lastTime = t;

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.y -= p.speed * dt;
      if (p.y < -20) particles[i] = spawn(true);
    }

    drawFrame(t);
    rafId = requestAnimationFrame(step);
  }

  function start() {
    resize();
    initParticles();

    if (reduceMotion) {
      // Respect reduced-motion: paint one calm, static frame instead of animating.
      drawFrame(0);
      return;
    }

    cancelAnimationFrame(rafId);
    lastTime = 0;
    rafId = requestAnimationFrame(step);
  }

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      resize();
      initParticles();
      if (reduceMotion) drawFrame(0);
    }, 150);
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else if (!reduceMotion) {
      lastTime = 0;
      rafId = requestAnimationFrame(step);
    }
  });

  start();
})();

/* --------------------------------------------------------------------------
   2. Story scroll-reveal
   -------------------------------------------------------------------------- */
(function storyReveal() {
  var items = document.querySelectorAll('.story-part');
  if (!items.length) return;

  if (!('IntersectionObserver' in window)) {
    // No IntersectionObserver support — just show everything.
    items.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.2,
    rootMargin: '0px 0px -8% 0px'
  });

  items.forEach(function (el) { observer.observe(el); });
})();

/* --------------------------------------------------------------------------
   3. Copy-to-clipboard + toast
   -------------------------------------------------------------------------- */
(function copyContract() {
  var buttons = document.querySelectorAll('[data-ca]');
  var toast = document.getElementById('toast');
  if (!buttons.length) return;

  var toastTimer = null;
  var defaultToastText = toast ? toast.textContent : '';

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message || defaultToastText;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2200);
  }

  // Fallback for browsers/contexts where navigator.clipboard is unavailable
  // (older browsers, some non-HTTPS local setups).
  function legacyCopy(text) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);

    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function flashButton(btn) {
    var label = btn.querySelector('.ca-label') || btn;
    var original = label.textContent;

    btn.classList.add('copied');
    label.textContent = 'Copied!';

    setTimeout(function () {
      btn.classList.remove('copied');
      label.textContent = original;
    }, 1800);
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var ca = btn.getAttribute('data-ca');
      if (!ca) return;

      copyText(ca).then(function (ok) {
        flashButton(btn);
        showToast(ok ? 'Contract address copied' : 'Copy failed — select and copy manually');
      });
    });
  });
})();
