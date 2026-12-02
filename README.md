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

The Home animation uses `position-track.css`, `position-track.js`, `survey-data.js`, and `survey-scene.js`. Its static preview is `assets/survey-still.svg`.

The **Take control** dialog shares the scene renderer. The robot drives forward at a fixed speed and visitors steer left or right. `survey-pilot.js` handles keyboard and touch input and plots the latest 30 seconds of lateral position error and outlier timestamps. `survey-pilot-model.js` estimates the robot's horizontal position and heading from noisy odometry and camera observations using an extended Kalman filter. The robot crosses a normal observation region, a region with few visible landmarks, and a region with a Gaussian mixture in the camera noise. The filter uses the nominal Gaussian measurement covariance throughout.

Publication figures and award images are optional. Entries without images display text only.
Images can be opened at a larger size by clicking their thumbnails.
