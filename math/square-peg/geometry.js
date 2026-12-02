"use strict";

const epsilon = 1e-8;

function add(first, second) {
  return { x: first.x + second.x, y: first.y + second.y };
}

function subtract(first, second) {
  return { x: first.x - second.x, y: first.y - second.y };
}

function scale(vector, factor) {
  return { x: vector.x * factor, y: vector.y * factor };
}

function dot(first, second) {
  return first.x * second.x + first.y * second.y;
}

function turn(vector) {
  return { x: -vector.y, y: vector.x };
}

function bounds(vertices) {
  return {
    left: Math.min(...vertices.map(vertex => vertex.x)),
    right: Math.max(...vertices.map(vertex => vertex.x)),
    bottom: Math.min(...vertices.map(vertex => vertex.y)),
    top: Math.max(...vertices.map(vertex => vertex.y)),
  };
}

function overlaps(first, second) {
  return first.left <= second.right + epsilon && first.right >= second.left - epsilon &&
    first.bottom <= second.top + epsilon && first.top >= second.bottom - epsilon;
}

function segmentTree(edges) {
  const box = {
    left: Infinity,
    right: -Infinity,
    bottom: Infinity,
    top: -Infinity,
  };
  for (const edge of edges) {
    box.left = Math.min(box.left, edge.box.left);
    box.right = Math.max(box.right, edge.box.right);
    box.bottom = Math.min(box.bottom, edge.box.bottom);
    box.top = Math.max(box.top, edge.box.top);
  }
  if (edges.length <= 8) return { box, edges };
  const axis = box.right - box.left >= box.top - box.bottom ? "x" : "y";
  const sorted = edges.slice().sort((first, second) =>
    first.start[axis] + first.end[axis] - second.start[axis] - second.end[axis]);
  const middle = Math.floor(sorted.length / 2);
  return { box, children: [segmentTree(sorted.slice(0, middle)), segmentTree(sorted.slice(middle))] };
}

function query(tree, box, matches = []) {
  if (!overlaps(tree.box, box)) return matches;
  if (tree.edges) {
    for (const edge of tree.edges) {
      if (overlaps(edge.box, box)) matches.push(edge);
    }
  } else {
    for (const child of tree.children) query(child, box, matches);
  }
  return matches;
}

function corner(base, first, second) {
  const box = bounds([base, add(base, first), add(base, second), add(add(base, first), second)]);
  return { base, first, second, box };
}

function lineFor(corner, edge, direction) {
  return {
    first: dot(corner.first, direction),
    second: dot(corner.second, direction),
    value: dot(subtract(edge.start, corner.base), direction),
  };
}

function intersect(first, second) {
  const det = first.first * second.second - first.second * second.first;
  const magnitude = Math.hypot(first.first, first.second) * Math.hypot(second.first, second.second);
  if (Math.abs(det) <= 1e-12 * magnitude) return null;
  return [
    (first.value * second.second - first.second * second.value) / det,
    (first.first * second.value - first.value * second.first) / det,
  ];
}

function liesOn(vertex, edge) {
  const offset = subtract(vertex, edge.start);
  const projection = dot(offset, edge.unit);
  return Math.abs(dot(offset, edge.normal)) <= epsilon &&
    projection >= -epsilon && projection <= edge.length + epsilon;
}

function rectangleOnEdges(first, second, third, fourth, thirdCorner, fourthCorner, ratio) {
  const thirdLine = lineFor(thirdCorner, third, third.normal);
  const fourthLine = lineFor(fourthCorner, fourth, fourth.normal);
  function rectangleAt([alpha, beta]) {
    if (alpha < -epsilon || alpha > 1 + epsilon || beta < -epsilon || beta > 1 + epsilon) return null;
    const start = add(first.start, scale(first.delta, alpha));
    const next = add(second.start, scale(second.delta, beta));
    const side = subtract(next, start);
    if (Math.hypot(side.x, side.y) * ratio <= epsilon) return null;
    const offset = scale(turn(side), ratio);
    const opposite = add(next, offset);
    const last = add(start, offset);
    return liesOn(opposite, third) && liesOn(last, fourth) ? [start, next, opposite, last] : null;
  }
  const parameters = intersect(thirdLine, fourthLine);
  if (parameters) return rectangleAt(parameters);

  const thirdProjection = lineFor(thirdCorner, third, third.unit);
  const fourthProjection = lineFor(fourthCorner, fourth, fourth.unit);
  const boundaries = [
    thirdLine,
    fourthLine,
    thirdProjection,
    { ...thirdProjection, value: thirdProjection.value + third.length },
    fourthProjection,
    { ...fourthProjection, value: fourthProjection.value + fourth.length },
    { first: 1, second: 0, value: 0 },
    { first: 1, second: 0, value: 1 },
    { first: 0, second: 1, value: 0 },
    { first: 0, second: 1, value: 1 },
  ];
  for (let index = 0; index < boundaries.length; index += 1) {
    for (let next = index + 1; next < boundaries.length; next += 1) {
      const candidate = intersect(boundaries[index], boundaries[next]);
      if (!candidate) continue;
      const rectangle = rectangleAt(candidate);
      if (rectangle) return rectangle;
    }
  }
  return null;
}

function sameRectangle(first, second) {
  return first.some((vertex, offset) => second.every((target, index) => {
    const candidate = first[(index + offset) % 4];
    return Math.abs(candidate.x - target.x) <= epsilon && Math.abs(candidate.y - target.y) <= epsilon;
  }));
}

function findRectangles(segments, ratio) {
  const origin = segments[0].start;
  let span = 0;
  for (const { start } of segments) {
    span = Math.max(span, Math.abs(start.x - origin.x), Math.abs(start.y - origin.y));
  }
  if (!span) return [];
  function normalize(vertex) {
    return { x: (vertex.x - origin.x) / span, y: (vertex.y - origin.y) / span };
  }
  const edges = [];
  for (const segment of segments) {
    const start = normalize(segment.start);
    const end = normalize(segment.end);
    const delta = subtract(end, start);
    const length = Math.hypot(delta.x, delta.y);
    if (length <= 1e-12) continue;
    const unit = scale(delta, 1 / length);
    edges.push({ index: edges.length, start, end, delta, length, unit, normal: turn(unit), box: bounds([start, end]) });
  }
  const tree = segmentTree(edges);
  const rectangles = [];
  for (const first of edges) {
    const rotatedFirst = scale(turn(first.delta), -ratio);
    for (const second of edges) {
      if (ratio === 1 && second.index < first.index) continue;
      const offset = scale(turn(subtract(second.start, first.start)), ratio);
      const rotatedSecond = scale(turn(second.delta), ratio);
      const thirdCorner = corner(add(second.start, offset), rotatedFirst, add(second.delta, rotatedSecond));
      const possibleThird = query(tree, thirdCorner.box).filter(edge => edge.index >= first.index);
      if (possibleThird.length === 0) continue;
      const fourthCorner = corner(add(first.start, offset), add(first.delta, rotatedFirst), rotatedSecond);
      const possibleFourth = query(tree, fourthCorner.box);
      for (const third of possibleThird) {
        for (const fourth of possibleFourth) {
          if (ratio === 1 && fourth.index < first.index) continue;
          const rectangle = rectangleOnEdges(first, second, third, fourth, thirdCorner, fourthCorner, ratio);
          if (rectangle && !rectangles.some(existing => sameRectangle(existing, rectangle))) {
            rectangles.push(rectangle);
          }
        }
      }
    }
  }
  return rectangles.map(rectangle => rectangle.map(vertex => add(origin, scale(vertex, span))));
}

self.addEventListener("message", ({ data }) => {
  self.postMessage(findRectangles(data.segments, data.ratio));
});
