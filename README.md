# Sohyun Kim

Source for my academic website: [sohyunkim3.github.io](https://sohyunkim3.github.io/).

A static website built with HTML, CSS, and JavaScript, hosted on GitHub Pages.

## Repository structure

```text
index.html       # Home, research introduction, and latest news
publications.html
news.html
about.html       # Background and awards
styles.css       # Shared styles and responsive layout
script.js        # Shared navigation, news badges, and image viewing
simulator/       # Home animation and interactive flight simulator
assets/
├── news/        # Photos shown on Home and News
├── cv.pdf       # Curriculum vitae
└── ...          # Profile photos, icons, and preview images
```

Publication figures are organized by paper.

```text
publications/
└── journal/
    ├── shaping-filter-ekf/            # figure.png
    ├── bayesian-cann/                 # figure.png
    ├── adaptive-tobit-kalman-filter/  # figure.png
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

Edit news entries in `news.html` in reverse chronological order. Home displays the first four automatically. Place news photos in `assets/news/`.

The Home animation uses `simulator/position-track.css`, `simulator/position-track.js`, `simulator/survey-data.js`, and `simulator/survey-scene.js`. Its static preview is `assets/survey-still.svg`.

The **Try the flight simulator** dialog shares the scene renderer. The quadcopter flies forward at a fixed airspeed and visitors steer left or right. In the wind zone, intermittent easterly gusts physically displace it westward. Air-relative odometry misses this drift, while the downward camera observes ground markers with the same nominal Gaussian noise throughout the map. In the sparse-marker zone, the drone runs on odometry between sightings. `simulator/survey-pilot-model.js` estimates horizontal position and heading with an extended Kalman filter. `simulator/survey-pilot.js` handles keyboard and touch steering and plots the latest 30 seconds of signed east–west position error with the gust intervals shaded.

Analytics records `site_flight_simulator_open` per opening and `site_flight_simulator_steer` on the first turn per opening.

Publication figures and award images are optional. Entries without images display text only.
Images can be opened at a larger size by clicking their thumbnails.
