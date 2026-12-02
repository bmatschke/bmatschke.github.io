"use strict";

const canvas = document.querySelector("#curve");
const context = canvas.getContext("2d");
const width = canvas.width / 2;
const height = canvas.height / 2;
const curveType = document.querySelector("#curve-type");
const ratio = document.querySelector("#aspect-ratio");
const ratioValue = document.querySelector("#ratio-value");
const fitPoints = document.querySelector("#fit-points");
const highContrast = document.querySelector("#high-contrast");
const result = document.querySelector("#result");
const removePoint = document.querySelector("#remove-point");
const fileInput = document.querySelector("#file");
const fileError = document.querySelector("#file-error");

const worker = new Worker("geometry.js");
let pendingSearch = null;
let searching = false;
let points;
let segments;
let rectangles = [];
let view;
let selected = -1;
let hovered = -1;
let highlighted = -1;
let drag = null;

context.scale(2, 2);
context.lineJoin = "round";

function point(x, y) {
  return { x, y };
}

function buildCurve() {
  const steps = curveType.value === "smooth" ? 10 : 1;
  const vertices = [];
  for (let index = 0; index < points.length; index += 1) {
    if (steps === 1) {
      vertices.push(points[index]);
      continue;
    }
    const controls = [-1, 0, 1, 2].map(offset => points[(index + offset + points.length) % points.length]);
    for (let step = 0; step < steps; step += 1) {
      const time = step / steps;
      const timeSquared = time * time;
      const timeCubed = timeSquared * time;
      const weights = [
        (1 - time) ** 3 / 6,
        (4 - 6 * timeSquared + 3 * timeCubed) / 6,
        (1 + 3 * time + 3 * timeSquared - 3 * timeCubed) / 6,
        timeCubed / 6,
      ];
      const vertex = point(0, 0);
      controls.forEach((control, controlIndex) => {
        vertex.x += control.x * weights[controlIndex];
        vertex.y += control.y * weights[controlIndex];
      });
      vertices.push(vertex);
    }
  }
  return vertices.map((start, index) => ({
    start,
    end: vertices[(index + 1) % vertices.length],
    after: Math.floor(index / steps),
  }));
}

function fitView() {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const span = Math.max(maxX - minX, (maxY - minY) * width / height);
  const worldWidth = 1.2 * Math.max(span || 20, Number.MIN_VALUE * width);
  view = { x: minX + (maxX - minX) / 2, y: minY + (maxY - minY) / 2, worldWidth };
}

function toCanvas({ x, y }) {
  return point(width / 2 + (x - view.x) / view.worldWidth * width,
    height / 2 - (y - view.y) / view.worldWidth * width);
}

function fromCanvas({ x, y }) {
  return point(view.x + (x - width / 2) / width * view.worldWidth,
    view.y - (y - height / 2) / width * view.worldWidth);
}

function strokePath(vertices, color, closed = false) {
  context.beginPath();
  vertices.forEach((vertex, index) => {
    const { x, y } = toCanvas(vertex);
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  if (closed) context.closePath();
  context.strokeStyle = color;
  context.stroke();
}

function draw() {
  const contrast = highContrast.checked;
  context.fillStyle = contrast ? "#fff" : "#e6e6ff";
  context.fillRect(0, 0, width, height);
  context.lineWidth = 2;
  strokePath(segments.map(segment => segment.start), contrast ? "#383838" : "#7373b2", true);

  if (highlighted !== -1 && hovered === -1 && !drag) {
    const section = segments.filter(segment => segment.after === highlighted);
    strokePath([section[0].start, ...section.map(segment => segment.end)], "#3b4276");
  }

  for (const rectangle of rectangles) {
    strokePath(rectangle, contrast ? "#176133" : "#b52e36", true);
  }

  points.forEach((control, index) => {
    const { x, y } = toCanvas(control);
    context.beginPath();
    context.arc(x, y, 4.5, 0, 2 * Math.PI);
    context.fillStyle = "#ab2639";
    context.fill();
    context.strokeStyle = "#fff";
    context.lineWidth = 1;
    context.stroke();
    if (index === selected || index === hovered) {
      context.beginPath();
      context.arc(x, y, 9, 0, 2 * Math.PI);
      context.strokeStyle = "#34335c";
      context.lineWidth = 1.5;
      context.stroke();
    }
  });
  removePoint.disabled = selected === -1 || points.length <= 3;
}

function showResult() {
  const name = Number(ratio.value) === 1 ? "square" : "rectangle";
  const count = rectangles.length;
  result.textContent = `${count} inscribed ${name}${count === 1 ? "" : "s"} found.`;
}

function startSearch() {
  if (searching || !pendingSearch) return;
  searching = true;
  worker.postMessage(pendingSearch);
  pendingSearch = null;
}

function search() {
  ratioValue.value = Number(ratio.value).toFixed(3);
  rectangles = [];
  result.textContent = "Searching the curve…";
  pendingSearch = { segments, ratio: Number(ratio.value) };
  startSearch();
  draw();
}

worker.addEventListener("message", ({ data }) => {
  searching = false;
  if (pendingSearch) {
    startSearch();
    return;
  }
  rectangles = data;
  showResult();
  draw();
});

worker.addEventListener("error", () => {
  result.textContent = "The rectangle search could not run. Reload the page to try again.";
});

function updateCurve() {
  segments = buildCurve();
  highlighted = -1;
  search();
}

function replacePoints(replacement) {
  if (drag) canvas.releasePointerCapture(drag.pointerId);
  points = replacement;
  selected = hovered = -1;
  drag = null;
  fileError.hidden = true;
  fitView();
  updateCurve();
}

function restart() {
  replacePoints([point(5, 5), point(8, 2), point(2, 3)]);
}

function canvasPosition(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * width / bounds.width,
    y: (event.clientY - bounds.top) * height / bounds.height,
    scale: width / bounds.width,
  };
}

function nearestPoint(position, radius) {
  let nearest = -1;
  let best = radius * position.scale;
  points.forEach((control, index) => {
    const { x, y } = toCanvas(control);
    const distance = Math.hypot(x - position.x, y - position.y);
    if (distance < best) {
      best = distance;
      nearest = index;
    }
  });
  return nearest;
}

function nearestSection(position) {
  let nearest = -1;
  let best = 24 * position.scale;
  for (const { start, end, after } of segments) {
    const origin = toCanvas(start);
    const target = toCanvas(end);
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const lengthSquared = dx * dx + dy * dy;
    const projection = (position.x - origin.x) * dx + (position.y - origin.y) * dy;
    const fraction = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, projection / lengthSquared));
    const distance = Math.hypot(position.x - origin.x - fraction * dx, position.y - origin.y - fraction * dy);
    if (distance < best) {
      best = distance;
      nearest = after;
    }
  }
  return nearest;
}

function deletePoint(index) {
  if (index < 0 || points.length <= 3 || drag) return;
  points.splice(index, 1);
  selected = Math.min(index, points.length - 1);
  hovered = -1;
  if (fitPoints.checked) fitView();
  updateCurve();
}

canvas.addEventListener("pointerdown", event => {
  if (drag || (event.button !== 0 && event.button !== 2)) return;
  const position = canvasPosition(event);
  selected = nearestPoint(position, event.pointerType === "touch" ? 20 : 10);
  hovered = -1;
  if (event.button === 2) {
    deletePoint(selected);
    draw();
    return;
  }
  event.preventDefault();
  canvas.focus({ preventScroll: true });
  if (selected === -1) {
    const section = nearestSection(position);
    if (section === -1) {
      draw();
      return;
    }
    selected = section + 1;
    points.splice(selected, 0, fromCanvas(position));
    updateCurve();
  }
  const origin = toCanvas(points[selected]);
  drag = {
    pointerId: event.pointerId,
    offset: point(origin.x - position.x, origin.y - position.y),
  };
  canvas.setPointerCapture(event.pointerId);
  draw();
});

canvas.addEventListener("pointermove", event => {
  const position = canvasPosition(event);
  if (drag) {
    if (event.pointerId !== drag.pointerId) return;
    const x = Math.min(width - 4, Math.max(4, position.x + drag.offset.x));
    const y = Math.min(height - 4, Math.max(4, position.y + drag.offset.y));
    points[selected] = fromCanvas(point(x, y));
    updateCurve();
    return;
  }
  if (event.pointerType === "touch") return;
  const nextPoint = nearestPoint(position, 10);
  const nextSection = nextPoint === -1 ? nearestSection(position) : -1;
  if (nextPoint === hovered && nextSection === highlighted) return;
  hovered = nextPoint;
  highlighted = nextSection;
  canvas.style.cursor = hovered !== -1 ? "grab" : highlighted !== -1 ? "crosshair" : "";
  draw();
});

function finishDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  drag = null;
  if (fitPoints.checked) fitView();
  draw();
}

canvas.addEventListener("pointerup", finishDrag);
canvas.addEventListener("pointercancel", finishDrag);
canvas.addEventListener("lostpointercapture", finishDrag);

canvas.addEventListener("pointerleave", () => {
  hovered = highlighted = -1;
  canvas.style.cursor = "";
  draw();
});

canvas.addEventListener("contextmenu", event => event.preventDefault());

canvas.addEventListener("keydown", event => {
  const movements = {
    ArrowUp: point(0, -1),
    ArrowDown: point(0, 1),
    ArrowLeft: point(-1, 0),
    ArrowRight: point(1, 0),
  };
  const movement = Object.hasOwn(movements, event.key) ? movements[event.key] : null;
  if (drag || !(movement || ["PageUp", "PageDown", "Insert", "Delete"].includes(event.key))) return;
  event.preventDefault();
  if (event.key === "PageUp" || event.key === "PageDown") {
    const direction = event.key === "PageUp" ? -1 : 1;
    selected = selected === -1 ? 0 : (selected + direction + points.length) % points.length;
    draw();
    return;
  }
  if (selected === -1) selected = 0;
  if (event.key === "Delete") {
    deletePoint(selected);
    draw();
    return;
  }
  if (movement) {
    const position = toCanvas(points[selected]);
    const step = event.shiftKey ? 12 : 3;
    points[selected] = fromCanvas(point(position.x + movement.x * step, position.y + movement.y * step));
  } else {
    const current = points[selected];
    const next = points[(selected + 1) % points.length];
    selected += 1;
    points.splice(selected, 0, point(current.x + (next.x - current.x) / 2, current.y + (next.y - current.y) / 2));
  }
  if (fitPoints.checked) fitView();
  updateCurve();
});

function parsePoints(source) {
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const imported = lines.map(line => {
    const body = line.startsWith("(") && line.endsWith(")") ? line.slice(1, -1) : line;
    const coordinates = body.split(";").map(value => value.trim());
    if (coordinates.length !== 2 || coordinates.some(value => !value ||
      !Number.isFinite(Number(value)) || Math.abs(Number(value)) > 1e100)) {
      throw new Error("Each line must contain a point in the form (x;y).");
    }
    return point(Number(coordinates[0]), Number(coordinates[1]));
  });
  if (imported.length < 3) throw new Error("A curve needs at least three control points.");
  return imported;
}

ratio.addEventListener("input", search);
curveType.addEventListener("change", updateCurve);
highContrast.addEventListener("change", draw);
fitPoints.addEventListener("change", () => {
  if (fitPoints.checked) fitView();
  draw();
});
document.querySelector("#restart").addEventListener("click", restart);
removePoint.addEventListener("click", () => deletePoint(selected));
document.querySelector("#open").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;
  fileInput.value = "";
  try {
    const source = await file.text();
    replacePoints(parsePoints(source));
  } catch (error) {
    fileError.textContent = `Could not open the curve. ${error.message}`;
    fileError.hidden = false;
  }
});
document.querySelector("#save").addEventListener("click", () => {
  const source = points.map(({ x, y }) => `(${x};${y})\n`).join("");
  const url = URL.createObjectURL(new Blob([source], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "square-peg.pts";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

restart();
