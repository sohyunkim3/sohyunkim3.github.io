# Sohyun Kim

Source for my academic website: [sohyunkim3.github.io](https://sohyunkim3.github.io/).

A static website built with HTML, CSS, and JavaScript, hosted on GitHub Pages.

## Repository structure

```text
index.html       # Home, wheelset demo, and railway paper
publications.html # Paper list and demo previews
seeker.html      # Tracking demo and Tobit Kalman filter paper
cann.html        # Spatial estimation demo and 2D Bayesian CANN paper
guestbook.html   # Guestbook and note form
news.html
about.html       # Background and awards
styles.css       # Shared styles and responsive layout
script.js        # Shared navigation, news badges, and image viewing
railway/         # Train and wheelset animation
censoring/       # Tracking animation and replay controls
cann/            # Woodland scene, neural field, and simulation controls
study.css        # Shared demo and paper layout
assets/
├── news/        # Photos shown on News
├── cv.pdf       # Curriculum vitae
└── ...          # Profile photos, icons, and preview images
```

Publication figures are organized by paper.

```text
publications/
└── journal/
    ├── shaping-filter-ekf/            # figure.png, preview.webp
    ├── bayesian-cann/                 # figure.png, preview.webp
    ├── adaptive-tobit-kalman-filter/  # figure.png, preview.webp
    └── lstm-kalman-filter/            # figure.png
```

Award images are organized by award.

```text
awards/
├── masters-excellence-scholarship/           # certificate.jpg
├── national-science-technology-scholarship/  # certificate.jpg
└── ev-energy-challenger/                     # certificate.jpg
```

## Content

Edit news entries in `news.html` in reverse chronological order. Place photos in `assets/news/`.

The miniature railway on the home page opens the wheelset demo at `index.html#wheelset`. The tracking demo is at `seeker.html` and the spatial estimation demo is at `cann.html`. Each demo has a paper section at `#paper`. The demos use illustrative data.

In the wheelset demo, the simulated wheelset accelerometers provide the most information about lateral offset, followed by the bogie and carbody sensors. The gains and noise levels illustrate this ordering and do not come from the paper. During playback, switching sensors affects subsequent measurements. While paused, changing a switch shows the same 12 seconds with that sensor combination used throughout the run. The ratio compares the current offset error variance (mm²) to the all-sensors filter at the same instant. The shaded band shows ±2 standard deviations.

In `publications.html`, a demo thumbnail opens the interactive scene and its title links to the paper section. Other illustrated entries open a dialog with the figure and abstract.

The guestbook uses the existing service configured in `guestbook.html`. The original `index.html#guestbook` link still works.
