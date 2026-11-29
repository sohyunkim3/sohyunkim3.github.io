(() => {
  const figure = document.querySelector('.tracking-figure');
  const data = window.surveyData;
  if (!figure || !data || !window.createSurveyScene) return;

  const still = figure.querySelector('img.tracking-plot');
  const play = figure.querySelector('.tracking-play');
  const playIcon = play.querySelector('path');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('class', 'tracking-plot');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'An underwater robot surveys a mapped seafloor. The two trails show its actual and estimated paths. As long as its camera can see seafloor markers, new observations update the position estimate and its uncertainty.');
  const drawScene = window.createSurveyScene(svg);
  const { duration } = data;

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
      time = (time + elapsed / 1000) % duration;
      lastTick = now;
      drawScene(data.sample(time));
    }
    frameId = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frameId);
    lastTick = null;
    if (playing && inView && !document.hidden) frameId = requestAnimationFrame(tick);
    refreshButton();
  }

  drawScene(data.sample(time));
  still.replaceWith(svg);
  play.hidden = false;
  play.addEventListener('click', () => {
    playing = !playing;
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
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
