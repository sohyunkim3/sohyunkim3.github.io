(() => {
  'use strict';
  const dialog = document.getElementById('survey-pilot');
  const launch = document.querySelector('.pilot-launch');
  if (!dialog?.showModal || !launch || !window.createSurveyScene || !window.createSurveyPilotModel) return;

  const scene = dialog.querySelector('.pilot-scene');
  const status = dialog.querySelector('.pilot-status');
  const chart = dialog.querySelector('.pilot-chart');
  const errorLine = chart.querySelector('.tracking-error-line');
  const errorBand = chart.querySelector('.tracking-error-band');
  const outlierTicks = chart.querySelector('.pilot-outliers');
  const regionLabels = new Map([...dialog.querySelectorAll('.pilot-region [data-region]')]
    .map(label => [label.dataset.region, label]));
  const upperLabel = chart.querySelector('.tracking-error-upper');
  const lowerLabel = chart.querySelector('.tracking-error-lower');
  const timeLabels = chart.querySelectorAll('.tracking-error-time span');
  const chartWindow = 30;
  const samples = [];
  const outliers = [];
  const buttons = [...dialog.querySelectorAll('[data-pilot-key]')];
  const keys = new Set();
  const pointers = new Map();
  let model;
  let drawScene;
  let frame;
  let lastTick;
  let activeRegion;

  const legend = document.querySelector('.tracking-figure .tracking-legend').cloneNode(true);
  status.before(legend);
  launch.hidden = false;

  function drawChart(state) {
    // Mark new outliers at the observation time and sample between them at about 8 Hz.
    const newOutlier = state.lastOutlierTime > (samples.at(-1)?.time ?? -Infinity);
    if (newOutlier) outliers.push(state.lastOutlierTime);
    if (!newOutlier && samples.length && state.time - samples.at(-1).time < 0.125) return;
    samples.push({ time: state.time, error: state.estimate[1] - state.truth[1], bound: 3 * Math.sqrt(state.variance[1]) });
    const start = Math.max(0, state.time - chartWindow);
    while (samples.length > 1 && samples[1].time < start) samples.shift();
    while (outliers.length && outliers[0] < start) outliers.shift();
    const limit = Math.max(1, Math.ceil(Math.max(...samples.map(p => Math.max(Math.abs(p.error), p.bound)))));
    const x = time => ((time - start) * 664 / chartWindow).toFixed(2);
    const point = (t, metres) => x(t) + ',' + (46 - 45 * metres / limit).toFixed(2);
    const points = samples.map(p => point(p.time, p.error));
    const upper = samples.map(p => point(p.time, p.bound));
    const lower = samples.map(p => point(p.time, -p.bound)).reverse();
    errorLine.setAttribute('d', 'M' + points.join('L'));
    errorBand.setAttribute('d', 'M' + upper.concat(lower).join('L') + 'Z');
    outlierTicks.setAttribute('d', outliers.map(time => 'M' + x(time) + ' 80V91').join(''));
    upperLabel.textContent = '+' + limit + ' m';
    lowerLabel.textContent = '−' + limit + ' m';
    timeLabels[0].textContent = Math.floor(start) + ' s';
    timeLabels[1].textContent = Math.floor(start + chartWindow) + ' s';
  }

  function render() {
    const state = model.state();
    drawScene(state);
    drawChart(state);
    if (state.region !== activeRegion) {
      regionLabels.get(activeRegion)?.removeAttribute('aria-current');
      regionLabels.get(state.region).setAttribute('aria-current', 'true');
      activeRegion = state.region;
    }
    const count = state.visible.length;
    const outlier = state.time - state.lastOutlierTime < 0.75;
    const observation = count ? count + (count === 1 ? ' marker in view' : ' markers in view') : 'No markers · dead reckoning';
    const notice = outlier ? (count ? 'Camera outlier · ' + observation : 'Recent camera outlier') : observation;
    const message = state.atBoundary ? 'Map edge · steer to continue' : notice;
    if (status.textContent !== message) status.textContent = message;
    status.classList.toggle('is-outlier', outlier && !state.atBoundary);
  }

  function held(key) {
    return keys.has(key) || [...pointers.values()].includes(key);
  }

  function showInput() {
    buttons.forEach(button => button.classList.toggle('is-held', held(button.dataset.pilotKey)));
  }

  function clearInput() {
    keys.clear();
    pointers.clear();
    showInput();
  }

  function tick(now) {
    if (!dialog.open || document.hidden) return;
    const elapsed = now - lastTick;
    if (elapsed >= 1000 / 30) {
      const turn = Number(held('ArrowLeft')) - Number(held('ArrowRight'));
      model.step(Math.min(elapsed / 1000, 0.12), turn);
      render();
      lastTick = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function syncFrame() {
    cancelAnimationFrame(frame);
    clearInput();
    if (dialog.open && !document.hidden) {
      lastTick = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function restart() {
    model = window.createSurveyPilotModel();
    if (!drawScene) drawScene = window.createSurveyScene(scene, { pilot: true, regions: model.regions });
    samples.length = 0;
    outliers.length = 0;
    render();
    syncFrame();
  }

  launch.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    restart();
  });
  dialog.querySelector('.pilot-reset').addEventListener('click', restart);
  dialog.querySelector('.pilot-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    syncFrame();
    launch.focus({ preventScroll: true });
  });

  const directions = new Set(buttons.map(button => button.dataset.pilotKey));
  dialog.addEventListener('keydown', event => {
    if (!directions.has(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    keys.add(event.key);
    showInput();
  });
  dialog.addEventListener('keyup', event => {
    if (!directions.has(event.key)) return;
    event.preventDefault();
    keys.delete(event.key);
    showInput();
  });
  for (const button of buttons) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.pilotKey);
      showInput();
    });
    const release = event => {
      pointers.delete(event.pointerId);
      showInput();
    };
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', event => event.preventDefault());
    button.addEventListener('click', event => {
      // A keyboard or assistive-technology button activation gives a short pulse.
      if (event.detail !== 0 || event.pointerType) return;
      model.step(0.12, button.dataset.pilotKey === 'ArrowLeft' ? 1 : -1);
      render();
    });
  }
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', syncFrame);
})();
