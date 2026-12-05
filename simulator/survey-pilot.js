(() => {
  'use strict';
  const dialog = document.getElementById('survey-pilot');
  const launch = document.querySelector('.pilot-launch');
  if (!dialog?.showModal || !launch || !window.createSurveyScene || !window.createSurveyPilotModel) return;

  const scene = dialog.querySelector('.pilot-scene');
  const status = dialog.querySelector('.pilot-status');
  const windNotice = dialog.querySelector('.pilot-wind');
  const windReading = windNotice.querySelector('.pilot-wind-speed');
  const chart = dialog.querySelector('.pilot-chart');
  const errorLine = chart.querySelector('.tracking-error-line');
  const errorBand = chart.querySelector('.tracking-error-band');
  const gustShading = chart.querySelector('.pilot-gusts');
  const regionLabels = new Map([...dialog.querySelectorAll('.pilot-region [data-region]')]
    .map(label => [label.dataset.region, label]));
  const upperLabel = chart.querySelector('.tracking-error-upper');
  const lowerLabel = chart.querySelector('.tracking-error-lower');
  const timeLabels = chart.querySelectorAll('.tracking-error-time span');
  const chartWindow = 30;
  const samples = [];
  const buttons = [...dialog.querySelectorAll('[data-pilot-key]')];
  const keys = new Set();
  const pointers = new Map();
  let model;
  let drawScene;
  let frame;
  let lastTick;
  let activeRegion;
  let hasSteered = false;

  const legend = document.querySelector('.tracking-figure .tracking-legend').cloneNode(true);
  status.before(legend);
  launch.hidden = false;

  function drawChart(state) {
    // Keep gust transitions even when they fall between the regular chart samples.
    const previous = samples.at(-1);
    if (previous?.gust === state.windGustActive && state.time - previous.time < 0.125) return;
    samples.push({
      time: state.time, gust: state.windGustActive,
      error: state.estimate[0] - state.truth[0], bound: 3 * Math.sqrt(state.variance[0])
    });
    const start = Math.max(0, state.time - chartWindow);
    while (samples.length > 1 && samples[1].time < start) samples.shift();
    const limit = Math.max(1, Math.ceil(Math.max(...samples.map(p => Math.max(Math.abs(p.error), p.bound)))));
    const x = time => ((time - start) * 664 / chartWindow).toFixed(2);
    const point = (t, metres) => x(t) + ',' + (46 - 45 * metres / limit).toFixed(2);
    const points = samples.map(p => point(p.time, p.error));
    const upper = samples.map(p => point(p.time, p.bound));
    const lower = samples.map(p => point(p.time, -p.bound)).reverse();
    errorLine.setAttribute('d', 'M' + points.join('L'));
    errorBand.setAttribute('d', 'M' + upper.concat(lower).join('L') + 'Z');
    const spans = [];
    let gustStart = null;
    for (const sample of samples) {
      if (sample.gust && gustStart === null) gustStart = Math.max(start, sample.time);
      if (!sample.gust && gustStart !== null) {
        spans.push([gustStart, sample.time]);
        gustStart = null;
      }
    }
    if (gustStart !== null) spans.push([gustStart, state.time]);
    gustShading.setAttribute('d', spans.map(([from, to]) => 'M' + x(from) + ' 1H' + x(to) + 'V91H' + x(from) + 'Z').join(''));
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
    windNotice.hidden = !state.windGustActive;
    if (state.windGustActive) {
      const speed = state.windSpeed.toFixed(1) + ' m/s westward';
      if (windReading.textContent !== speed) windReading.textContent = speed;
    }
    const observation = count ? count + (count === 1 ? ' marker in view' : ' markers in view') : 'No markers · dead reckoning';
    const message = state.atBoundary ? 'Map edge · steer to continue' : observation;
    if (status.textContent !== message) status.textContent = message;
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

  function advance(dt, turn) {
    model.step(dt, turn);
    if (turn && !hasSteered) {
      hasSteered = true;
      window.sendSiteEvent?.('flight_simulator_steer');
    }
    render();
  }

  function tick(now) {
    if (!dialog.open || document.hidden) return;
    const elapsed = now - lastTick;
    if (elapsed >= 1000 / 30) {
      const turn = Number(held('ArrowLeft')) - Number(held('ArrowRight'));
      advance(Math.min(elapsed / 1000, 0.12), turn);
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
    render();
    syncFrame();
  }

  launch.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.showModal();
    dialog.scrollTop = 0;
    hasSteered = false;
    restart();
    window.sendSiteEvent?.('flight_simulator_open');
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
      advance(0.12, button.dataset.pilotKey === 'ArrowLeft' ? 1 : -1);
    });
  }
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', syncFrame);
})();
