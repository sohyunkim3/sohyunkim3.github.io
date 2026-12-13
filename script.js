// The Google tag in the page head queues events while its SDK loads. Only the
// public site sends these events; previews and local checks stay out of reports.
function sendSiteEvent(name, parameters = {}) {
  if (window.location.hostname !== 'sohyunkim3.github.io' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', `site_${name}`, { send_to: 'G-3KG1H16RN8', ...parameters });
  } catch {
    // Analytics must never interrupt navigation or the figure viewer.
  }
}

function trackContentClick(event) {
  if (event.type === 'click' && event.button !== 0) return;
  if (event.type === 'auxclick' && event.button !== 1) return;

  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  const link = target?.closest('a[href]');
  if (!link) return;

  const profileEvent = link.dataset.profileEvent;
  if (profileEvent) {
    sendSiteEvent(profileEvent);
    return;
  }

  if (link.origin === window.location.origin && link.pathname === '/assets/cv.pdf') {
    sendSiteEvent('cv_open');
    return;
  }

  const publication = link.closest('.publication[data-paper-slug], .study[data-paper-slug]');
  const paperSlug = publication?.dataset.paperSlug;
  if (!paperSlug || link.matches('.study-title-link')) return;

  if (link.matches('.figure-link, .publication-body h3 a, .paper-original')) {
    const viewing = event.defaultPrevented || (link.matches('.figure-link') && !publication.querySelector('.publication-body h3 a'));
    sendSiteEvent(viewing ? 'figure_open' : 'publication_click', { paper_slug: paperSlug });
  }
}

document.addEventListener('click', trackContentClick);
document.addEventListener('auxclick', trackContentClick);

function updateNewsBadges() {
  const dayMs = 24 * 60 * 60 * 1000;
  const seoulOffsetMs = 9 * 60 * 60 * 1000;
  const today = Math.floor((Date.now() + seoulOffsetMs) / dayMs);

  for (const entry of document.querySelectorAll('.news-list .news-entry')) {
    const title = entry.querySelector('.news-title');
    const value = entry.querySelector('time[datetime]')?.dateTime;
    if (!title || !value) continue;

    // Month-only entries use the first day of the month for the 30-day window.
    const isoDate = value.length === 7 ? value + '-01' : value;
    const date = new Date(isoDate + 'T00:00:00Z');
    const age = today - date.getTime() / dayMs;
    const recent = age >= 0 && age < 30 && date.toISOString().slice(0, 10) === isoDate;
    const badge = title.querySelector('.news-new');
    if (!recent) {
      badge?.remove();
    } else if (!badge) {
      const label = document.createElement('span');
      label.className = 'news-new';
      label.textContent = 'NEW';
      title.append(label);
    }
  }
}

// Follow Home bookmarks from the former single-page site.
if (document.body.matches('.home')) {
  const oldSections = new Map([
    ['#publications', 'publications.html'],
    ['#journal-articles', 'publications.html'],
    ['#conference-papers', 'publications.html'],
    ['#background', 'about.html'],
    ['#news', 'news.html']
  ]);
  const { hash, search } = window.location;
  const page = oldSections.get(hash);
  if (page) window.location.replace(`${page}${search}${hash}`);
}

// Optional publication and award images share one viewer. Missing or failed
// images leave the original text-only entry intact.
let figureViewer;
let viewerImage;
let viewerFigure;
let viewerTitle;
let viewerTakeaway;
let viewerTakeawayText;
let viewerDetails;
let viewerAbstractHeading;
let viewerAbstract;
let viewerPaperLink;
let lastFigureLink;
let gallery = [];
let photoIndex = 0;
let previousPhoto, nextPhoto;
const canShowViewer = typeof HTMLDialogElement !== 'undefined' && !!HTMLDialogElement.prototype.showModal;

function changePhoto(delta) {
  if (!gallery.length) return;
  photoIndex = (photoIndex + delta + gallery.length) % gallery.length;
  const image = gallery[photoIndex];
  viewerImage.alt = image.alt;
  viewerImage.src = image.src;
  const position = gallery.length > 1 ? `Photo ${photoIndex+1} of ${gallery.length}. ` : '';
  figureViewer.setAttribute('aria-label', position + (image.alt || 'Photo'));
}

function photoControl(label, symbol, delta) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = delta < 0 ? 'viewer-prev' : 'viewer-next';
  button.setAttribute('aria-label', label);
  button.textContent = symbol;
  button.addEventListener('click', () => changePhoto(delta));
  return button;
}

function linkArrow() {
  const icon = document.createElement('span');
  icon.className = 'link-arrow';
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

function openFigure(event, link, image, title, paper, photos = []) {
  if (!canShowViewer || event?.defaultPrevented) return;
  if (event && link.matches('a') && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
  event?.preventDefault();

  if (!figureViewer) {
    figureViewer = document.createElement('dialog');
    figureViewer.className = 'figure-viewer';
    figureViewer.setAttribute('aria-labelledby', 'figure-viewer-title');
    const toolbar = document.createElement('div');
    toolbar.className = 'viewer-toolbar';
    viewerTitle = document.createElement('p');
    viewerTitle.id = 'figure-viewer-title';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'viewer-close';
    close.setAttribute('aria-label', 'Close figure');
    close.autofocus = true;
    close.textContent = '×';
    close.addEventListener('click', () => figureViewer.close());

    viewerPaperLink = document.createElement('a');
    viewerPaperLink.className = 'viewer-paper-link';
    viewerPaperLink.target = '_blank';
    viewerPaperLink.rel = 'noopener';
    viewerPaperLink.append('Read paper', linkArrow());
    viewerPaperLink.hidden = true;
    const trackPaperClick = event => {
      if (event.type === 'click' && event.button !== 0) return;
      if (event.type === 'auxclick' && event.button !== 1) return;
      const paperSlug = event.currentTarget.dataset.paperSlug;
      if (paperSlug) sendSiteEvent('publication_click', { paper_slug: paperSlug });
    };
    viewerPaperLink.addEventListener('click', trackPaperClick);
    viewerPaperLink.addEventListener('auxclick', trackPaperClick);
    const toolbarActions = document.createElement('div');
    toolbarActions.className = 'viewer-toolbar-actions';
    toolbarActions.append(viewerPaperLink, close);
    toolbar.append(viewerTitle, toolbarActions);

    viewerTakeaway = document.createElement('div');
    viewerTakeaway.className = 'viewer-takeaway';
    viewerTakeaway.hidden = true;
    const takeawayLabel = document.createElement('span');
    takeawayLabel.className = 'viewer-takeaway-label';
    takeawayLabel.textContent = 'In brief';
    viewerTakeawayText = document.createElement('p');
    viewerTakeawayText.className = 'viewer-takeaway-text';
    viewerTakeaway.append(takeawayLabel, viewerTakeawayText);

    const content = document.createElement('div');
    content.className = 'viewer-content';
    viewerFigure = document.createElement('figure');
    viewerFigure.className = 'viewer-figure';
    viewerImage = document.createElement('img');
    viewerDetails = document.createElement('section');
    viewerDetails.className = 'viewer-details';
    viewerDetails.setAttribute('aria-labelledby', 'viewer-abstract-heading');
    viewerDetails.hidden = true;
    viewerAbstractHeading = document.createElement('h2');
    viewerAbstractHeading.id = 'viewer-abstract-heading';
    viewerAbstractHeading.textContent = 'Abstract';
    viewerAbstract = document.createElement('div');
    viewerAbstract.className = 'viewer-abstract';
    viewerDetails.append(viewerAbstractHeading, viewerAbstract);
    content.append(viewerFigure, viewerDetails);
    previousPhoto = photoControl('Previous photo', '‹', -1);
    nextPhoto = photoControl('Next photo', '›', 1);
    figureViewer.append(toolbar, viewerTakeaway, content, previousPhoto, nextPhoto);
    document.body.append(figureViewer);

    figureViewer.addEventListener('keydown', key => {
      if (gallery.length < 2 || key.altKey || key.ctrlKey || key.metaKey) return;
      if (key.key !== 'ArrowRight' && key.key !== 'ArrowLeft') return;
      key.preventDefault();
      changePhoto(key.key === 'ArrowRight' ? 1 : -1);
    });

    figureViewer.addEventListener('click', click => {
      const bounds = figureViewer.getBoundingClientRect();
      if (click.target === figureViewer && (
        click.clientX < bounds.left || click.clientX > bounds.right ||
        click.clientY < bounds.top || click.clientY > bounds.bottom
      )) figureViewer.close();
    });
    figureViewer.addEventListener('close', () => {
      // A different photo may already be open when this queued close event arrives.
      if (figureViewer.open) return;
      document.body.classList.remove('figure-is-open');
      viewerImage.removeAttribute('src');
      viewerImage.removeAttribute('alt');
      viewerFigure.replaceChildren();
      viewerTakeawayText.textContent = '';
      viewerTakeaway.hidden = true;
      viewerAbstract.replaceChildren();
      viewerAbstractHeading.textContent = 'Abstract';
      viewerDetails.hidden = true;
      viewerPaperLink.removeAttribute('href');
      delete viewerPaperLink.dataset.paperSlug;
      viewerPaperLink.hidden = true;
      gallery = [];
      figureViewer.classList.remove('is-publication', 'is-photo');
      if (document.activeElement === document.body) lastFigureLink?.focus({ preventScroll: true });
    });
  }

  lastFigureLink = link;
  gallery = photos;
  figureViewer.classList.toggle('is-photo', gallery.length > 0);
  previousPhoto.hidden = nextPhoto.hidden = gallery.length < 2;
  viewerTitle.textContent = title || '';
  viewerTitle.hidden = !title;
  if (gallery.length) {
    figureViewer.removeAttribute('aria-labelledby');
    photoIndex = gallery.indexOf(image);
    changePhoto(0);
  } else {
    figureViewer.removeAttribute('aria-label');
    figureViewer.setAttribute('aria-labelledby','figure-viewer-title');
    viewerImage.src = image.src;
    viewerImage.alt = image.alt;
  }
  const abstract = paper?.matches('.publication') ? paper.querySelector('template.publication-abstract') : null;
  const hasAbstract = Boolean(abstract?.content.textContent.trim());
  if (hasAbstract) {
    const original = document.createElement('a');
    original.href = image.src;
    original.target = '_blank';
    original.rel = 'noopener';
    original.setAttribute('aria-label', `Open original image in a new tab: ${image.alt}`);
    original.append(viewerImage);
    viewerFigure.replaceChildren(original);
  } else {
    viewerFigure.replaceChildren(viewerImage);
  }
  const takeaway = hasAbstract ? abstract.dataset.takeaway?.trim() || '' : '';
  viewerTakeawayText.textContent = takeaway;
  viewerTakeaway.hidden = !takeaway;
  viewerAbstract.replaceChildren();
  viewerAbstractHeading.textContent = abstract?.dataset.label?.trim() || 'Abstract';
  viewerDetails.hidden = !hasAbstract;
  figureViewer.classList.toggle('is-publication', hasAbstract);
  const paperLink = hasAbstract ? paper.querySelector('.publication-body h3 a') : null;
  viewerPaperLink.hidden = !paperLink;
  viewerPaperLink.removeAttribute('href');
  delete viewerPaperLink.dataset.paperSlug;
  if (hasAbstract) viewerAbstract.append(abstract.content.cloneNode(true));
  if (paperLink) {
    viewerPaperLink.href = paperLink.href;
    const paperSlug = paper.dataset.paperSlug?.trim();
    if (paperSlug) viewerPaperLink.dataset.paperSlug = paperSlug;
  }
  figureViewer.showModal();
  figureViewer.scrollTop = 0;
  viewerDetails.scrollTop = 0;
  document.body.classList.add('figure-is-open');
}

// Keep bookmarks to sections that moved off the original home page.
if (document.body.classList.contains('home')) {
  function followHomeBookmark() {
    if (location.hash === '#guestbook') location.replace('guestbook.html');
    if (location.hash === '#news') location.replace('news.html');
    if (location.hash === '#about') location.replace('about.html');
  }
  followHomeBookmark();
  window.addEventListener('hashchange', followHomeBookmark);
}

// The railway handles its own navigation. The other demos default to Publications.
if (document.body.matches('.cann, .replay, .lstm') && new URLSearchParams(location.search).get('from') === 'home') {
  const nav = document.querySelector('.site-header nav');
  const home = nav.querySelector('a[href$="index.html"]');
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  home.setAttribute('aria-current', 'location');
  for (const link of document.querySelectorAll('.demo-return')) {
    link.href = home.href;
    link.replaceChildren(link.querySelector('.link-arrow'), 'Back to home');
  }
}

// Only visitors landing on the paper need a pointer to the demo above it.
const demoShortcut = document.querySelector('.study-links [data-study-jump]');
if (demoShortcut) {
  const updateShortcut = () => { demoShortcut.hidden = location.hash !== '#paper'; };
  updateShortcut();
  window.addEventListener('hashchange', updateShortcut);
}

// A paper and its demo share one history entry, including when opened from Home.
for (const link of document.querySelectorAll('[data-study-jump]')) {
  link.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const section = document.getElementById(link.hash.slice(1));
    if (!section || section.hidden) return;
    history.replaceState(history.state, '', link.hash);
    event.preventDefault();
    if (demoShortcut) demoShortcut.hidden = true;
    section.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
}

for (const link of document.querySelectorAll('.study-enlarge')) {
  if (!canShowViewer) continue;
  const title = document.getElementById('paper-title').textContent;
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => openFigure(event, link, link.querySelector('img'), title, null));
}

// Retain the former publication permalink used in older news links.
if (location.hash === '#shaping-filter-ekf') {
  const railway = document.querySelector('#shaping-filter-ekf .study-title-link');
  if (railway) location.replace(railway.href);
}

for (const paper of document.querySelectorAll('.publication, .award-list li')) {
  const source = paper.dataset.image?.trim();
  if (!source) continue;

  const isPublication = paper.matches('.publication');
  const title = paper.querySelector(isPublication ? '.publication-body h3' : '.award-body strong')?.textContent.trim() || 'Figure';
  const figure = document.createElement('figure');
  figure.className = isPublication ? 'publication-figure' : 'award-figure';
  const link = document.createElement('a');
  link.className = 'figure-link';
  link.href = source;
  link.target = '_blank';
  link.rel = 'noopener';
  const hasAbstract = isPublication && Boolean(paper.querySelector('template.publication-abstract')?.content.textContent.trim());
  const heading = paper.querySelector('.publication-body h3 a');
  if (canShowViewer) link.setAttribute('aria-haspopup', 'dialog');
  if (hasAbstract && heading && canShowViewer) {
    // Keep a real DOI for keyboard shortcuts, the context menu and modified clicks.
    link.href = heading.href;
    heading.setAttribute('aria-haspopup', 'dialog');
    heading.addEventListener('click', event => openFigure(event, heading, image, title, paper));
  }
  const actionLabel = hasAbstract ? 'View figure and abstract' : isPublication ? 'Enlarge figure' : 'View certificate';
  link.setAttribute('aria-label', `${actionLabel}: ${title}`);
  link.title = actionLabel;
  const image = document.createElement('img');
  image.alt = paper.dataset.imageAlt?.trim() || `Figure for ${title}`;
  image.loading = 'lazy';
  image.decoding = 'async';
  link.append(image);
  if (!isPublication) {
    const zoom = document.createElement('span');
    zoom.className = 'figure-zoom';
    zoom.setAttribute('aria-hidden', 'true');
    zoom.append(linkArrow());
    link.append(zoom);
  }
  figure.append(link);
  if (isPublication) paper.append(figure);
  else paper.prepend(figure);
  paper.classList.add('has-image');

  image.addEventListener('load', () => {
    image.width = image.naturalWidth;
    image.height = image.naturalHeight;
  });
  image.addEventListener('error', () => {
    figure.remove();
    paper.classList.remove('has-image');
  }, { once: true });
  link.addEventListener('click', event => {
    if (isPublication) openFigure(event, link, image, title, paper);
    else openFigure(event, link, image, '', null, [image]);
  });
  image.src = source;
  if (hasAbstract && location.hash === '#' + paper.id) {
    // A direct link from News should open the paper and leave its entry underneath.
    openFigure(null, heading, image, title, paper);
  }
}

// Only images belonging to the current entry participate in its gallery.
function enablePhotoViewer(container, selector, heading) {
  const photos = Array.from(container.querySelectorAll(selector));
  if (!canShowViewer || !photos.length) return;
  const opener = image => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', event => openFigure(event, button, image, '', null, photos));
    return button;
  };
  for (const image of photos) {
    const button = opener(image);
    button.setAttribute('aria-label', `Enlarge image: ${image.alt}`);
    image.replaceWith(button);
    button.append(image);
  }
  if (heading && !heading.querySelector('a,button')) {
    const button = opener(photos[0]);
    button.className = 'news-open';
    button.append(...heading.childNodes);
    heading.append(button);
  }
}

for (const portrait of document.querySelectorAll('.about-photo')) {
  enablePhotoViewer(portrait, ':scope > img');
}

if (document.querySelector('[data-news-source]')) {
  for (const entry of document.querySelectorAll('.news-entry')) {
    enablePhotoViewer(entry, '.news-media > img', entry.querySelector('.news-title'));
  }
  const railway = document.querySelector('.news-link[href="https://doi.org/10.1080/00423114.2026.2768431"]');
  if (railway) {
    const view = document.createElement('a');
    view.className = 'news-link view-publication';
    view.href = 'index.html?from=publications#paper';
    view.textContent = 'View publication';
    railway.after(view);
  }
  updateNewsBadges();
  window.addEventListener('pageshow', updateNewsBadges);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateNewsBadges();
  });
}
