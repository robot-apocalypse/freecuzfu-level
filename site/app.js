(function () {
  const ZERO_KEY = 'level.zero';
  const PX_PER_DEG = 7;
  const MAX_DIST = 138;
  const LEVEL_THRESHOLD_DEG = 0.5;

  const levelEl = document.getElementById('level');
  const bubbleGroup = document.getElementById('bubble-group');
  const readoutX = document.getElementById('readout-x');
  const readoutY = document.getElementById('readout-y');
  const zeroBtn = document.getElementById('zero-btn');
  const resetBtn = document.getElementById('reset-btn');
  const permModal = document.getElementById('perm-modal');
  const permTitle = document.getElementById('perm-title');
  const permMsg = document.getElementById('perm-msg');
  const permStart = document.getElementById('perm-start');

  let zero = { beta: 0, gamma: 0 };
  try {
    const stored = JSON.parse(localStorage.getItem(ZERO_KEY) || 'null');
    if (stored && typeof stored.beta === 'number' && typeof stored.gamma === 'number') {
      zero = stored;
      resetBtn.hidden = false;
    }
  } catch (_) { /* ignore */ }

  let lastBeta = 0, lastGamma = 0;
  let pendingBeta = null, pendingGamma = null;
  let rafScheduled = false;
  let hasReceivedEvent = false;
  let noMotionTimer = null;

  function fmt(v) {
    const abs = Math.abs(v);
    const sign = v > 0.05 ? '+' : v < -0.05 ? '−' : ' ';
    return sign + abs.toFixed(1) + '°';
  }

  function scheduleRender() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(render);
  }

  function render() {
    rafScheduled = false;
    if (pendingBeta == null || pendingGamma == null) return;
    const b = pendingBeta - zero.beta;
    const g = pendingGamma - zero.gamma;
    // Bubble floats up-slope: gamma > 0 (right side down) → bubble goes left
    let bx = -g * PX_PER_DEG;
    let by = -b * PX_PER_DEG;
    const dist = Math.hypot(bx, by);
    if (dist > MAX_DIST) {
      bx = bx / dist * MAX_DIST;
      by = by / dist * MAX_DIST;
    }
    bubbleGroup.setAttribute('transform', `translate(${bx.toFixed(1)} ${by.toFixed(1)})`);
    readoutX.textContent = fmt(g);
    readoutY.textContent = fmt(b);
    const isLevel = Math.abs(g) < LEVEL_THRESHOLD_DEG && Math.abs(b) < LEVEL_THRESHOLD_DEG;
    levelEl.classList.toggle('is-level', isLevel);
  }

  function onOrientation(e) {
    if (e.beta == null || e.gamma == null) return;
    hasReceivedEvent = true;
    if (noMotionTimer) { clearTimeout(noMotionTimer); noMotionTimer = null; }
    lastBeta = e.beta;
    lastGamma = e.gamma;
    pendingBeta = e.beta;
    pendingGamma = e.gamma;
    scheduleRender();
  }

  function showNoMotion() {
    permTitle.textContent = 'No motion detected';
    permMsg.textContent = 'This needs to run on a phone or tablet with motion sensors.';
    permStart.hidden = true;
    permModal.hidden = false;
  }

  function start() {
    window.addEventListener('deviceorientation', onOrientation);
    permModal.hidden = true;
    noMotionTimer = setTimeout(() => {
      if (!hasReceivedEvent) showNoMotion();
    }, 2500);
  }

  function needsPerm() {
    return typeof DeviceOrientationEvent !== 'undefined'
      && typeof DeviceOrientationEvent.requestPermission === 'function';
  }

  if (needsPerm()) {
    permModal.hidden = false;
    permStart.addEventListener('click', async () => {
      try {
        const state = await DeviceOrientationEvent.requestPermission();
        if (state === 'granted') {
          start();
        } else {
          permMsg.textContent = 'Permission denied. Reload the page to try again.';
        }
      } catch (err) {
        permMsg.textContent = 'Could not request permission. Try reloading.';
      }
    });
  } else {
    start();
  }

  zeroBtn.addEventListener('click', () => {
    zero = { beta: lastBeta, gamma: lastGamma };
    localStorage.setItem(ZERO_KEY, JSON.stringify(zero));
    resetBtn.hidden = false;
  });

  resetBtn.addEventListener('click', () => {
    zero = { beta: 0, gamma: 0 };
    localStorage.removeItem(ZERO_KEY);
    resetBtn.hidden = true;
  });

  // PWA install
  (function () {
    if (window.matchMedia('(display-mode: standalone)').matches) return;
    const btn = document.getElementById('install-btn');
    let deferred;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
      btn.textContent = '⊕ Install';
      btn.hidden = false;
      btn.addEventListener('click', () => alert('Tap the Share icon, then "Add to Home Screen".'));
      return;
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferred = e;
      btn.hidden = false;
    });
    window.addEventListener('appinstalled', () => { btn.hidden = true; deferred = null; });
    btn.addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') btn.hidden = true;
      deferred = null;
    });
  }());
}());
