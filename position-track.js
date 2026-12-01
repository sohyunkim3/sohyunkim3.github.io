(() => {
  const figure = document.querySelector('.tracking-figure');
  const data = window.surveyData;
  if (!figure || !data || !window.createSurveyScene) return;

  const still = figure.querySelector('img.tracking-plot');
  const play = figure.querySelector('.tracking-play');
  const pilot = document.getElementById('survey-pilot');
  const playIcon = play.querySelector('path');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('class', 'tracking-plot');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'An underwater robot surveys a mapped seafloor. The two trails show its actual and estimated paths. As long as its camera can see seafloor markers, new observations update the position estimate and its uncertainty.');
  const drawScene = window.createSurveyScene(svg);
  const { duration } = data;
  const playbackRate = 2;

  function prepareErrorPlot(chart) {
    if (!chart || !data.sample(0).variance) return;
    const plot = chart.querySelector('.tracking-error-plot');
    const { width, height } = plot.viewBox.baseVal;
    const midline = height / 2;
    const x = seconds => width * seconds / duration;
    const signedError = sample => sample.estimate[1] - sample.truth[1];
    const times = new Set([duration]);
    for (let t = 0; t < duration; t += .25) times.add(t);
    for (const t of data.fixTimes) {
      // Both sides of a correction occupy the same pixel on the time axis.
      if (t > 0) times.add(Math.max(0, t - 1e-7));
      times.add(t);
    }
    const samples = Array.from(times).sort((a, b) => a - b).map(t => {
      const state = data.sample(t);
      return { x: x(t), error: signedError(state), bound: 3 * Math.sqrt(state.variance[1]) };
    });
    let extent = 0;
    for (const { error, bound } of samples) extent = Math.max(extent, Math.abs(error), bound);
    const limit = Math.max(1, Math.ceil(extent));
    const y = metres => midline - (midline - 1) * metres / limit;
    const point = (px, metres) => px.toFixed(2) + ',' + y(metres).toFixed(2);
    const line = samples.map(s => point(s.x, s.error));
    const upper = samples.map(s => point(s.x, s.bound));
    const lower = samples.map(s => point(s.x, -s.bound)).reverse();
    chart.querySelector('.tracking-error-line').setAttribute('d', 'M' + line.join('L'));
    chart.querySelector('.tracking-error-band').setAttribute('d', 'M' + upper.concat(lower).join('L') + 'Z');
    chart.querySelector('.tracking-error-upper').textContent = '+' + limit + ' m';
    chart.querySelector('.tracking-error-lower').textContent = '−' + limit + ' m';
    const reveal = plot.querySelector('.tracking-error-reveal');
    const cursor = chart.querySelector('.tracking-error-cursor');
    const marker = chart.querySelector('.tracking-error-point');
    chart.hidden = false;
    return state => {
      const px = x(state.time);
      const py = y(signedError(state));
      reveal?.setAttribute('width', px);
      cursor.setAttribute('x1', px);
      cursor.setAttribute('x2', px);
      marker.setAttribute('x1', px);
      marker.setAttribute('x2', px + .01);
      marker.setAttribute('y1', py);
      marker.setAttribute('y2', py);
    };
  }

  const drawError = prepareErrorPlot(document.querySelector('.tracking-error'));
  function render(time) {
    const state = data.sample(time);
    drawScene(state);
    drawError?.(state);
  }

  let time = Number(figure.dataset.startTime);
  let playing = !reducedMotion.matches;
  let inView = !('IntersectionObserver' in window);
  let frameId = 0;
  let lastTick = null;

  function refreshButton() {
    play.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
    playIcon.setAttribute('d', playing ? 'M4 3h2.5v10H4z M9.5 3H12v10H9.5z' : 'M5 2.5 13 8 5 13.5Z');
  }

  function tick(now) {
    if (lastTick === null) lastTick = now;
    const elapsed = now - lastTick;
    if (elapsed >= 1000 / 30) {
      time = (time + playbackRate * elapsed / 1000) % duration;
      lastTick = now;
      render(time);
    }
    frameId = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frameId);
    lastTick = null;
    if (playing && inView && !document.hidden && !pilot?.open) frameId = requestAnimationFrame(tick);
    refreshButton();
  }

  render(time);
  still.replaceWith(svg);
  play.hidden = false;
  play.addEventListener('click', () => {
    playing = !playing;
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  if (pilot) new MutationObserver(syncPlayback).observe(pilot, { attributes: true, attributeFilter: ['open'] });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) playing = false;
    syncPlayback();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(figure);
  }
  syncPlayback();
})();
