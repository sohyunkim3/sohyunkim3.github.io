// Level, depth-controlled survey robot with body-frame odometry and a downward camera.
(() => {
  'use strict';

  const depthCoordinate = 3.6;
  const focalLength = 260; // pixels, measured from the principal point
  const pixelNoise = 7;
  const outlierProbability = .18;
  const outlierPixelNoise = 60;
  const simulationStep = 1 / 30;
  const forwardSpeed = 2.4; // metres per second
  const regions = [
    { id: 'normal', from: 0, to: 22.5 },
    { id: 'sparse', from: 22.5, to: 36 },
    { id: 'outliers', from: 36, to: 60 }
  ];
  const landmarks = [
    [3, -6], [5, 1], [8, -.7], [12, .3], [16, -.5], [20, .8],
    [4, 7], [9, 9], [13, 5], [17, 10], [21, 6],
    [8, -9], [12, -5], [17, -8], [20, -12],
    [38, -.4], [42, .7], [46, -.5], [51, .4], [56, -.8],
    [38, 6], [42, 10], [47, 5], [53, 9], [58, 6],
    [38, -8], [42, -5], [47, -10], [53, -6], [57, -11]
  ];

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
  const transpose = matrix => matrix[0].map((_, j) => matrix.map(row => row[j]));
  const multiply = (left, right) => left.map(row =>
    right[0].map((_, j) => row.reduce((sum, value, k) => sum + value * right[k][j], 0))
  );

  function camera(pose, marker, groundZ) {
    const [x, y, heading] = pose;
    const dx = marker[0] - x, dy = marker[1] - y;
    const c = Math.cos(heading), s = Math.sin(heading);
    const scale = focalLength / (depthCoordinate - groundZ);
    const u = scale * (c * dx + s * dy);
    const v = scale * (-s * dx + c * dy);
    return { u, v, scale, c, s };
  }

  window.createSurveyPilotModel = () => {
    const seabedZ = landmarks.map(([x, y]) => window.surveyData.floor(x, y));
    const truth = [6, 0, 0]; // x, y, yaw; depth and attitude about the other axes are known
    const estimate = [6.18, -.2, .065];
    let covariance = [[.16, 0, 0], [0, .16, 0], [0, 0, .0225]];
    let time = 0, remainder = 0, fix = -1, fixTime = -Infinity;
    let region, lastOutlierTime = -Infinity, lastOutlierMarker = -1, atBoundary = false;
    let visible = [];
    const nextObservation = landmarks.map(() => -Infinity);
    const truthTrail = [], estimateTrail = [];
    let tick = 0;
    let seed = 48629;
    function uniform() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    function normal() {
      return Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
    }
    const xyz = pose => [pose[0], pose[1], depthCoordinate];

    function move(turn) {
      const yawChange = turn * 1.25 * simulationStep;
      const midYaw = truth[2] + yawChange / 2;
      const requestedDistance = forwardSpeed * simulationStep;
      const dx = requestedDistance * Math.cos(midYaw), dy = requestedDistance * Math.sin(midYaw);
      // The survey boundary stops translation. Odometry senses the distance actually travelled.
      let fraction = 1;
      const minX = regions[0].from, maxX = regions[regions.length - 1].to;
      if (dx > 0) fraction = Math.min(fraction, (maxX - truth[0]) / dx);
      if (dx < 0) fraction = Math.min(fraction, (minX - truth[0]) / dx);
      if (dy > 0) fraction = Math.min(fraction, (14 - truth[1]) / dy);
      if (dy < 0) fraction = Math.min(fraction, (-14 - truth[1]) / dy);
      atBoundary = fraction < 1;
      truth[0] = clamp(truth[0] + dx * fraction, minX, maxX);
      truth[1] = clamp(truth[1] + dy * fraction, -14, 14);
      truth[2] = wrap(truth[2] + yawChange);
      return [requestedDistance * fraction, yawChange];
    }

    function predict(distance, yawChange) {
      // Independent body-frame displacement noise and gyro noise, integrated over this step.
      const qPosition = .012 * simulationStep + .004 * Math.abs(distance);
      const qYaw = .0003 * simulationStep + .0004 * Math.abs(yawChange);
      const forward = distance + Math.sqrt(qPosition) * normal();
      const lateral = Math.sqrt(qPosition) * normal();
      const yaw = yawChange + Math.sqrt(qYaw) * normal();
      const heading = estimate[2] + yaw / 2;
      const dx = forward * Math.cos(heading) - lateral * Math.sin(heading);
      const dy = forward * Math.sin(heading) + lateral * Math.cos(heading);
      estimate[0] += dx;
      estimate[1] += dy;
      estimate[2] = wrap(estimate[2] + yaw);
      const F = [[1, 0, -dy], [0, 1, dx], [0, 0, 1]];
      const propagated = multiply(multiply(F, covariance), transpose(F));
      const gyroJacobian = [-dy / 2, dx / 2, 1];
      covariance = propagated.map((row, i) => row.map((value, j) =>
        value + gyroJacobian[i] * qYaw * gyroJacobian[j] + (i === j && i < 2 ? qPosition : 0)
      ));
    }

    function correct(marker, observedU, observedV) {
      const { u, v, scale, c, s } = camera(estimate, landmarks[marker], seabedZ[marker]);
      const H = [[-scale*c, -scale*s, v], [scale*s, -scale*c, -u]];
      const PHt = multiply(covariance, transpose(H));
      const S = multiply(H, PHt);
      const R = pixelNoise ** 2;
      S[0][0] += R;
      S[1][1] += R;
      const determinant = S[0][0] * S[1][1] - S[0][1] * S[1][0];
      const inverse = [[S[1][1], -S[0][1]], [-S[1][0], S[0][0]]]
        .map(row => row.map(value => value / determinant));
      const gain = multiply(PHt, inverse);
      for (let i = 0; i < 3; i++) estimate[i] += gain[i][0] * (observedU-u) + gain[i][1] * (observedV-v);
      estimate[2] = wrap(estimate[2]);

      // Joseph form preserves positive semidefiniteness through long sequences of camera updates.
      const A = multiply(gain, H).map((row, i) => row.map((value, j) => (i === j ? 1 : 0) - value));
      const priorTerm = multiply(multiply(A, covariance), transpose(A));
      const obsTerm = multiply(gain, transpose(gain));
      covariance = priorTerm.map((row, i) => row.map((value, j) => value + R * obsTerm[i][j]));
    }

    function observe() {
      // The two internal boundaries describe where the robot is, independently of camera visibility.
      region = regions.find(({ to }, i) => truth[0] < to || i === regions.length - 1).id;
      visible = [];
      landmarks.forEach((marker, i) => {
        const { u, v } = camera(truth, marker, seabedZ[i]);
        if (Math.abs(u) > focalLength * .65 || Math.abs(v) > focalLength * .48) {
          nextObservation[i] = -Infinity;
          return;
        }
        visible.push(i);
        if (time + 1e-9 < nextObservation[i]) return;
        // Draw camera noise from a Gaussian mixture in the outlier region. The EKF
        // still uses the nominal covariance so its reported uncertainty can be optimistic.
        const outlier = region === 'outliers' && uniform() < outlierProbability;
        const noise = outlier ? outlierPixelNoise : pixelNoise;
        correct(i, u + noise * normal(), v + noise * normal());
        if (outlier) {
          lastOutlierTime = time;
          lastOutlierMarker = i;
        }
        const due = Number.isFinite(nextObservation[i]) ? nextObservation[i] : time;
        nextObservation[i] = due + .25;
        fix = i;
        fixTime = time;
      });
    }

    function saveTrail() {
      truthTrail.push(xyz(truth));
      estimateTrail.push(xyz(estimate));
      if (truthTrail.length > 300) {
        truthTrail.shift();
        estimateTrail.shift();
      }
    }

    observe();
    saveTrail();
    return {
      regions,
      step(dt, turn = 0) {
        if (!Number.isFinite(dt) || dt <= 0) return;
        remainder += dt;
        const steering = clamp(turn, -1, 1);
        while (remainder + 1e-10 >= simulationStep) {
          remainder -= simulationStep;
          time = ++tick * simulationStep;
          const [distance, yawChange] = move(steering);
          predict(distance, yawChange);
          observe();
          if (tick % 6 === 0) saveTrail();
        }
      },
      state() {
        const variance = [covariance[0][0], covariance[1][1], 0];
        return {
          time, truth: xyz(truth), heading: truth[2], estimate: xyz(estimate),
          region, lastOutlierTime, lastOutlierMarker, atBoundary,
          covariance, variance, radii: variance.map(value => Math.sqrt(5.991465 * value)),
          landmarks, visible, fix: visible.includes(fix) ? fix : -1, fixAge: time - fixTime,
          truthTrail: [...truthTrail, xyz(truth)], estimateTrail: [...estimateTrail, xyz(estimate)]
        };
      }
    };
  };
})();
