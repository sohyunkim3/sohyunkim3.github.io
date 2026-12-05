// An oblique view of a survey drone and its estimated position above mapped terrain.
(() => {
  "use strict";

  const ns = "http://www.w3.org/2000/svg";
  const tau = 2 * Math.PI;
  const windAccent = "#a77849";
  const floor = (x, y) => window.surveyData.floor(x, y);
  // Project metres to SVG coordinates. The vertical exaggeration separates the
  // vehicle and the ground footprints in the shallow side view.
  const horizontalX = 15.55, horizontalY = 8.6;
  const verticalX = 2, verticalY = -8.2, verticalZ = -26;

  function project([x, y, z]) {
    return [
      332 + (x - 15.5) * horizontalX + y * horizontalY,
      154 + (x - 15.5) * verticalX + y * verticalY + z * verticalZ
    ];
  }

  function element(parent, tag, attributes = {}) {
    const child = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) child.setAttribute(key, value);
    parent.appendChild(child);
    return child;
  }

  function path(points, close = false) {
    if (points.length === 0) return "";
    return "M" + points.map(point => project(point).map(n => n.toFixed(1)).join(",")).join("L") + (close ? "Z" : "");
  }

  function ground(x, y) {
    return [x, y, floor(x, y)];
  }

  function drawObservationRegions(parent, regions, points) {
    const yCoordinates = points[0].map(point => point[1]);
    const front = points.map(column => column[0]);
    const back = points.map(column => column[column.length - 1]).reverse();
    const palette = {
      normal: { fill: "#8ebd9e", opacity: ".10", boundary: "#367a67" },
      sparse: { fill: "#a1adbc", opacity: ".36", boundary: "#68798c" },
      wind: { fill: "#ebc792", opacity: ".31", boundary: windAccent }
    };

    // Trace the existing height field so the zone edges sit on the terrain.
    for (const { id, from, to } of regions) {
      const left = yCoordinates.map(y => ground(from, y));
      const right = yCoordinates.map(y => ground(to, y));
      const inside = ([x]) => x > from && x < to;
      const outline = [...front.filter(inside), ...right, ...back.filter(inside), ...left.slice().reverse()];
      const color = palette[id];
      element(parent, "path", {
        d: path(outline, true), fill: color.fill, "fill-opacity": color.opacity, "data-survey-region": id
      });
      if (from !== front[0][0]) {
        element(parent, "path", {
          d: path(left), fill: "none", stroke: color.boundary,
          "stroke-width": "1.1", "stroke-opacity": ".72", "stroke-dasharray": "3 3"
        });
      }
    }
  }

  function drawBed(parent, pilot, regions) {
    // Include the complete camera footprints at both ends of the run.
    const [xMin, xMax, yMin, yMax, nx, ny] = pilot
      ? [0, 60, -14, 14, 90, 42]
      : [-1.65, 32.8, -6.5, 6.5, 64, 28];
    const points = Array.from({ length: nx + 1 }, (_, i) =>
      Array.from({ length: ny + 1 }, (_, j) => ground(xMin + i * (xMax - xMin) / nx, yMin + j * (yMax - yMin) / ny))
    );
    const front = points.map(column => column[0]);
    const right = points[nx];
    for (const [edge, fill] of [[front, "#c1d9d7"], [right, "#adc9c7"]]) {
      const bottom = edge.slice().reverse().map(([x, y, z]) => [x, y, z - .26]);
      element(parent, "path", { d: path([...edge, ...bottom], true), fill });
    }
    const perimeter = [...front, ...right, ...points.map(column => column[ny]).reverse(), ...points[0].slice().reverse()];
    element(parent, "path", { d: path(perimeter, true), fill: "#eaf2f1" });

    // Connect the boundaries of each elevation band into compact SVG paths.
    // Two triangles per cell avoid ambiguous four-way contour crossings.
    const bands = [
      [-.48, "#e1eeeb"], [-.30, "#d9e9e5"], [-.12, "#d1e4df"],
      [.06, "#c9dfd9"], [.24, "#c1dad2"], [.42, "#b9d6cb"], [.60, "#b3d0c5"]
    ];
    bands.forEach(([level, fill]) => {
      const loops = new Map();
      const key = ([x,y]) => x.toFixed(5) + "," + y.toFixed(5);
      function crossing(p, q) {
        const s = (level - p[2]) / (q[2] - p[2]);
        return [p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1]), level];
      }
      function edge(p, q) {
        if (key(p) !== key(q)) loops.set(key(p), [p, key(q)]);
      }
      for (let i = 0; i < nx; i++) {
        for (let j = 0; j < ny; j++) {
          const a = points[i][j], b = points[i + 1][j], c = points[i + 1][j + 1], d = points[i][j + 1];
          for (const triangle of [[a, b, c], [a, c, d]]) {
            let from, to;
            for (let k = 0; k < 3; k++) {
              const p = triangle[k], q = triangle[(k + 1) % 3];
              if (p[2] >= level && q[2] < level) from = crossing(p, q);
              if (p[2] < level && q[2] >= level) to = crossing(p, q);
            }
            if (from && to) edge(from, to);
          }
        }
      }
      // Elevation bands meeting the map edge close along the appropriate part of its perimeter.
      for (let i = 0; i < perimeter.length; i++) {
        const p = perimeter[i], q = perimeter[(i + 1) % perimeter.length];
        if (p[2] >= level && q[2] >= level) edge(p, q);
        else if (p[2] >= level) edge(p, crossing(p, q));
        else if (q[2] >= level) edge(crossing(p, q), q);
      }
      const outlines = [];
      while (loops.size) {
        const contour = [];
        let first = loops.keys().next().value;
        while (loops.has(first)) {
          const [vertex, next] = loops.get(first);
          contour.push(vertex);
          loops.delete(first);
          first = next;
        }
        outlines.push(path(contour, true));
      }
      element(parent, "path", { d: outlines.join(""), fill, stroke: "#79a199", "stroke-width": ".75", "stroke-opacity": ".6" });
    });

    if (pilot) drawObservationRegions(parent, regions, points);

    const grid = [];
    for (let i = 4; i < nx; i += 6) grid.push(path(points[i]));
    for (let j = 4; j < ny; j += 4) grid.push(path(points.map(column => column[j])));
    element(parent, "path", { d: grid.join(""), fill: "none", stroke: "#fcffff", "stroke-width": ".65", "stroke-opacity": ".65" });
    element(parent, "path", { d: path(perimeter, true), fill: "none", stroke: "#a9c6c2", "stroke-width": ".95" });
  }

  function drawLandmark(group, x, y) {
    const [u, v] = project(ground(x, y));
    const mark = element(group, "g", { transform: "translate(" + u + " " + v + ") scale(1.14)" });
    const ring = element(mark, "ellipse", { rx: "6.5", ry: "2.5", fill: "none", stroke: "#397c76", "stroke-width": ".9", opacity: "0" });
    element(mark, "path", { d: "M-3.8,0 0,-1.6 3.8,0 0,1.6Z", fill: "#94b7ad" });
    element(mark, "path", { d: "M0,0V-4", fill: "none", stroke: "#537a72", "stroke-width": "1.2" });
    const head = element(mark, "path", { d: "M0,-8.5 3.1,-5.5 0,-2.5 -3.1,-5.5Z", stroke: "#517b72", fill: "#f8fcf7", "stroke-width": "1.1" });
    return { ring, head };
  }

  function bodyPoint(origin, heading, forward, side, height) {
    const c = Math.cos(heading), s = Math.sin(heading);
    return [origin[0] + c * forward - s * side, origin[1] + s * forward + c * side, origin[2] + height];
  }

  function cameraCorners(origin, heading) {
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([f, s]) => {
      let height = origin[2];
      let p;
      for (let i = 0; i < 6; i++) {
        p = bodyPoint(origin, heading, f * .65 * height, s * .48 * height, 0);
        p[2] = floor(p[0], p[1]);
        height = origin[2] - p[2];
      }
      return p;
    });
  }

  function buildDrone(group) {
    // Assemblies are drawn in body coordinates. Their affine projection rotates
    // with yaw and preserves the circular rotor discs in perspective.
    const dark = "#233e44";
    const litEdge = "#6c8586";
    const camera = element(group, "g");
    element(camera, "path", { d: "M-2.9 -6V-2M2.9 -6V-2", stroke: dark, "stroke-width": 1.8 });
    element(camera, "path", { d: "M-4.6 -2.8H4.6L3.6 2.7H-3.6Z", fill: "#345c62", stroke: dark, "stroke-width": 1.1 });
    element(camera, "circle", { cy: .4, r: 1.65, fill: "#b8ded6", stroke: "#22464d", "stroke-width": .65 });
    const frame = element(group, "g");
    const arms = "M-1.18 -.94L-.49 -.31H.38L1.15 -.94M-1.18 .94L-.49 .31H.38L1.15 .94";
    element(frame, "path", { d: arms, stroke: dark, "stroke-width": ".23", fill: "none" });
    element(frame, "path", { d: arms, stroke: litEdge, "stroke-width": ".073", fill: "none" });
    const shell = "M-.74 -.23L-.5 -.4 .38 -.33 .75 -.17 .86 0 .75 .17 .38 .33 -.5 .4 -.74 .23Z";
    element(frame, "path", { d: shell, fill: "#3b5758", stroke: dark, "stroke-width": ".09" });

    const motors = element(group, "g");
    const blades = [];
    for (const forward of [-1.18, 1.15]) {
      for (const side of [-.94, .94]) {
        const hub = element(motors, "g", { transform: `translate(${forward} ${side})`, "data-drone-rotor": "" });
        element(hub, "circle", { r: ".18", fill: dark, stroke: litEdge, "stroke-width": ".054" });
        element(hub, "circle", { r: ".59", fill: "#f8fbf7", "fill-opacity": ".18", stroke: "#44666a", "stroke-opacity": ".43", "stroke-width": ".042" });
        blades.push(element(hub, "path", { d: "M-.55 -.025Q-.38 -.18 -.04 -.045L.55 .025Q.38 .18 .04 .045Z", fill: dark, "fill-opacity": ".85" }));
        element(hub, "circle", { r: ".083", fill: forward > 0 ? "#9dd3c6" : "#c0c7c0" });
      }
    }

    const upper = element(group, "g");
    element(upper, "path", { d: shell, fill: "#bd8438", stroke: "#754d27", "stroke-width": ".065" });
    element(upper, "path", { d: "M-.64 -.17L-.44 -.31 .34 -.25 .7 -.11 .79 0 .47 .12 -.39 .10Z", fill: "#f4bb59" });
    element(upper, "path", { d: "M-.49 -.16L-.31 -.24 .34 -.195 .57 -.10", fill: "none", stroke: "#ffe1a3", "stroke-width": ".065" });
    element(upper, "path", { d: "M.64 -.10L.73 -.066 .66 0", fill: "none", stroke: "#a9ded2", "stroke-width": ".074" });

    return (origin, yaw, time) => {
      const [u, v] = project(origin);
      const [fx, fy] = project(bodyPoint(origin, yaw, 1, 0, 0));
      const [sx, sy] = project(bodyPoint(origin, yaw, 0, 1, 0));
      const matrix = `matrix(${fx-u} ${fy-v} ${sx-u} ${sy-v} ${u} `;
      frame.setAttribute("transform", matrix + v + ")");
      upper.setAttribute("transform", matrix + (v - 3.4) + ")");
      motors.setAttribute("transform", matrix + (v - 2.1) + ")");
      const [cx, cy] = project(bodyPoint(origin, yaw, .38, 0, -.24));
      camera.setAttribute("transform", `translate(${cx} ${cy})`);
      blades.forEach((blade, i) => {
        const direction = i === 0 || i === 3 ? 1 : -1;
        blade.setAttribute("transform", `rotate(${(time * 180 * direction + 51 * i) % 360})`);
      });
    };
  }

  function buildWind(group) {
    // Arrowheads travel along the projected east–west axis. Integrating gust
    // speed keeps the flow moving west as a gust strengthens or fades.
    group.setAttribute("data-wind-streaks", "");
    group.setAttribute("pointer-events", "none");
    const angle = Math.atan2(verticalX, horizontalX) * 180 / Math.PI;
    const lanes = [-32, -17, 16, 31].map((offset, i) => {
      const stream = element(group, "g");
      const length = 13 + i % 2 * 4;
      const d = `M${length} 0Q7 1 0 0M3.5 -2L0 0L3.5 2`;
      element(stream, "path", { d, fill: "none", stroke: "#fff6e7", "stroke-width": 2.4 });
      element(stream, "path", { d, fill: "none", stroke: windAccent, "stroke-width": 1.15 });
      return { stream, offset };
    });
    let phase = 0, previousTime;
    return ({ time, truth, windSpeed, windGustActive }) => {
      if (time < previousTime) phase = 0;
      const dt = Math.max(0, time - (previousTime ?? time));
      previousTime = time;
      group.setAttribute("display", windGustActive ? "inline" : "none");
      if (!windGustActive) return;
      const spread = 152;
      phase = (phase + dt * windSpeed * horizontalX) % spread;
      const [x, y] = project(truth);
      group.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
      const intensity = Math.min(.8, .40 + windSpeed * .22);
      lanes.forEach(({stream, offset}, i) => {
        const travelled = (phase + i * 47 + 8) % spread;
        stream.setAttribute("transform", `translate(${spread / 2 - travelled} ${offset})`);
        stream.setAttribute("opacity", intensity * Math.min(1, travelled / 13, (spread - travelled) / 13));
      });
    };
  }

  function uncertaintySurface(position, radii, crossXY = 0) {
    const [cx,cy] = project(position);
    const [rx,ry,rz] = radii;
    const xx = (horizontalX*rx)**2 + (horizontalY*ry)**2 + 2*horizontalX*horizontalY*crossXY;
    const yy = (verticalX*rx)**2 + (verticalY*ry)**2 + (verticalZ*rz)**2 + 2*verticalX*verticalY*crossXY;
    const xy = horizontalX*verticalX*rx*rx + horizontalY*verticalY*ry*ry
      + (horizontalX*verticalY + horizontalY*verticalX)*crossXY;
    const delta = Math.hypot(xx-yy, 2*xy);
    const a = Math.sqrt((xx+yy+delta)/2), b = Math.sqrt(Math.max(0,(xx+yy-delta)/2));
    const angle = .5 * Math.atan2(2*xy,xx-yy) * 180 / Math.PI;
    return { cx, cy, rx: a, ry: b, transform: "rotate(" + angle + " " + cx + " " + cy + ")" };
  }

  function uncertaintyRings(position, radii) {
    const lines = [];
    for (let axis = 0; axis < 3; axis++) {
      const ring = [];
      for (let i = 0; i < 40; i++) {
        const angle = tau * i / 40;
        const point = position.slice(), a = (axis+1)%3, b = (axis+2)%3;
        point[a] += radii[a] * Math.cos(angle);
        point[b] += radii[b] * Math.sin(angle);
        ring.push(point);
      }
      lines.push(path(ring, true));
    }
    return lines.join("");
  }

  // Use the same vertical scale at every screen width. A narrow screen shows
  // a smaller neighbourhood around the robot without shrinking the vehicle.
  function followVehicle(svg) {
    const width = 1040, height = 220;
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    let camera, previousTime;
    return ({ truth: [x, y, z], time }) => {
      const target = project([x, y, .42*z + .58*floor(x, y)]);
      if (!camera || time < previousTime) camera = target;
      const blend = 1 - Math.exp(-5 * Math.max(0, time - (previousTime ?? time)));
      camera[0] += blend * (target[0] - camera[0]);
      camera[1] += blend * (target[1] - camera[1]);
      svg.setAttribute("viewBox", [camera[0] - width/2, camera[1] - height/2, width, height].join(" "));
      previousTime = time;
    };
  }

  window.createSurveyScene = (svg, { pilot = false, regions = [] } = {}) => {
    svg.replaceChildren();
    svg.setAttribute("xmlns", ns);
    svg.setAttribute("viewBox", "0 0 664 250");
    const art = element(svg, "g", { "stroke-linejoin": "round", "stroke-linecap": "round" });
    drawBed(art, pilot, regions);
    const follow = pilot ? followVehicle(svg) : null;
    const baseFoot = element(art, "path", { fill: "#438f90", "fill-opacity": ".18", stroke: "#45898a", "stroke-width": "1.35" });
    const markers = element(art, "g");
    let landmarkKey = "", markerEls = [];
    const cone = element(art, "path", { fill: "#71b8b5", "fill-opacity": ".115" });
    const coneEdges = element(art, "path", { fill: "none", stroke: "#52989a", "stroke-width": "1.10", "stroke-opacity": ".77" });
    const fixRay = element(art, "path", { fill: "none", stroke: "#317f7b", "stroke-width": "1.3", "stroke-dasharray": "2 3" });
    const truthTrail = element(art, "path", { fill: "none", stroke: "#af823c", "stroke-width": "2.2" });
    const estimateTrail = element(art, "path", { fill: "none", stroke: "#256f76", "stroke-width": "2.1", "stroke-dasharray": "4.6 3.4" });
    const envelope = element(art, "ellipse", { fill: "#76b6bd", "fill-opacity": ".17", stroke: "#43858e", "stroke-width": "1.1" });
    const wire = pilot ? null : element(art, "path", { fill: "none", stroke: "#498b94", "stroke-width": "1", "stroke-opacity": ".95" });
    const pos = element(art, "circle", { r: "2.2", fill: "#276c75", stroke: "#fff", "stroke-width": ".7" });
    const drawWind = pilot ? buildWind(element(art, "g")) : null;
    const drone = buildDrone(element(art, "g"));
    return state => {
      if (follow) follow(state);
      const key = state.landmarks.join("|");
      if (landmarkKey !== key) {
        markers.replaceChildren();
        markerEls = state.landmarks.map(([x,y]) => drawLandmark(markers, x, y));
        landmarkKey = key;
      }
      markerEls.forEach(({ring,head}, index) => {
        const visible = state.visible.includes(index);
        ring.setAttribute("opacity", visible ? ".95" : "0");
        head.setAttribute("fill", visible ? "#47948e" : "#f8fcf7");
      });
      const corners = cameraCorners(state.truth, state.heading);
      baseFoot.setAttribute("d", path(corners, true));
      cone.setAttribute("d", corners.map((p,i) => path([state.truth, p, corners[(i+1)%4]], true)).join(""));
      coneEdges.setAttribute("d", corners.map(p => path([state.truth,p])).join(""));
      const fix = state.landmarks[state.fix];
      const fixOpacity = fix ? Math.max(0, 1 - state.fixAge / .22) : 0;
      fixRay.setAttribute("d", fixOpacity > 0 ? path([state.truth, ground(...fix)]) : "");
      fixRay.setAttribute("opacity", fixOpacity);
      truthTrail.setAttribute("d", path(state.truthTrail));
      estimateTrail.setAttribute("d", path(state.estimateTrail));
      // In pilot mode depth is known, and the 95% ellipse includes the XY
      // correlation from the navigation filter (chi-squared, two dimensions).
      const crossXY = pilot ? 5.991464547 * state.covariance[0][1] : 0;
      for (const [attr, value] of Object.entries(uncertaintySurface(state.estimate, state.radii, crossXY))) envelope.setAttribute(attr, value);
      if (wire) wire.setAttribute("d", uncertaintyRings(state.estimate, state.radii));
      const [u,v] = project(state.estimate);
      pos.setAttribute("cx", u);
      pos.setAttribute("cy", v);
      if (drawWind) drawWind(state);
      drone(state.truth, state.heading, state.time);
    };
  };
})();
