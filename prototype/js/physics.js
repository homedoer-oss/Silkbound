// Verlet Physics Web Engine for Silkbound
(function (global) {
  let nextNodeId = 1;
  let nextSegId = 1;

  function distSq(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    return dx * dx + dy * dy;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  // Project point P onto segment AB, returns { x, y, t, dist }
  function projectPointOnSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) {
      return { x: ax, y: ay, t: 0, dist: dist(px, py, ax, ay) };
    }
    let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const x = ax + t * dx;
    const y = ay + t * dy;
    return { x, y, t, dist: dist(px, py, x, y) };
  }

  // Segment-segment intersection, returns { x, y, t, u } or null
  function segmentIntersection(ax, ay, bx, by, cx, cy, dx, dy) {
    const rX = bx - ax;
    const rY = by - ay;
    const sX = dx - cx;
    const sY = dy - cy;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) < 1e-6) return null;

    const uNumerator = (cx - ax) * rY - (cy - ay) * rX;
    const tNumerator = (cx - ax) * sY - (cy - ay) * sX;
    const t = tNumerator / denom;
    const u = uNumerator / denom;

    if (t > 0.04 && t < 0.96 && u > 0.04 && u < 0.96) {
      return {
        x: ax + t * rX,
        y: ay + t * rY,
        t,
        u
      };
    }
    return null;
  }

  class WebPhysics {
    constructor() {
      this.nodes = [];
      this.segments = [];
      this.width = 400;
      this.height = 750;
      this.gravity = 0.045;
      this.damping = 0.965;
      this.iterations = 5;
      this.onSegmentBroken = null;
      this.protectedNode = null;
      this.strengthMult = 1.0;
      this.windGust = 0; // extra horizontal wind force during gust events
    }

    reset(width, height, customAnchors = null, safeTop = 0, safeBottom = 0) {
      this.width = width;
      this.height = height;
      this.nodes = [];
      this.segments = [];
      this.initAnchors(width, height, customAnchors, safeTop, safeBottom);
    }

    initAnchors(w, h, customAnchors = null, safeTop = 0, safeBottom = 0) {
      if (Array.isArray(customAnchors) && customAnchors.length >= 6) {
        customAnchors.forEach((p) => {
          this.createNode(p.x, p.y, true, true);
        });
        return;
      }

      const topY = Math.min(h * 0.34, 96 + Math.max(0, safeTop));
      const botY = Math.max(topY + 220, h - 94 - Math.max(0, safeBottom));
      const midY1 = topY + (botY - topY) * 0.28;
      const midY2 = topY + (botY - topY) * 0.66;
      const padX = 24;

      const pts = [
        { x: w * 0.22, y: topY },
        { x: w * 0.5, y: topY - 6 },
        { x: w * 0.78, y: topY },
        { x: w - padX, y: midY1 },
        { x: w - padX + 4, y: midY2 },
        { x: w * 0.76, y: botY },
        { x: w * 0.24, y: botY },
        { x: padX - 4, y: midY2 },
        { x: padX, y: midY1 }
      ];

      pts.forEach((p) => {
        this.createNode(p.x, p.y, true, true);
      });
    }

    createNode(x, y, pinned = false, isAnchor = false) {
      const node = {
        id: nextNodeId++,
        x,
        y,
        oldX: x,
        oldY: y,
        pinned,
        isAnchor
      };
      this.nodes.push(node);
      return node;
    }

    createSegment(a, b, type = 'sticky') {
      if (a === b) return null;
      // Avoid duplicate segment between same nodes
      const exists = this.segments.find(
        (s) => (s.a === a && s.b === b) || (s.a === b && s.b === a)
      );
      if (exists) return exists;

      const restLen = Math.max(8, dist(a.x, a.y, b.x, b.y));
      const isElastic = type === 'elastic';
      const seg = {
        id: nextSegId++,
        a,
        b,
        restLen,
        type,
        stiffness: isElastic ? 0.55 : 0.92,
        maxStretch: (isElastic ? 2.65 : 1.78) * this.strengthMult,
        strain: 0,
        chewDamage: 0,
        dew: Math.random() < 0.35 ? 0.25 + Math.random() * 0.5 : null
      };
      this.segments.push(seg);
      return seg;
    }

    findSnapPoint(x, y, maxDist = 30) {
      // 1. Anchors & existing nodes (prefer anchors slightly)
      let bestNode = null;
      let bestNodeDist = maxDist;

      for (const n of this.nodes) {
        const d = dist(x, y, n.x, n.y);
        const bonus = n.isAnchor ? 6 : 0;
        if (d < bestNodeDist + bonus && d < maxDist + 6) {
          bestNodeDist = d - bonus;
          bestNode = n;
        }
      }
      if (bestNode) {
        return { kind: 'node', node: bestNode, x: bestNode.x, y: bestNode.y };
      }

      // 2. Projection onto existing segments
      let bestSeg = null;
      let bestProj = null;
      let bestSegDist = maxDist * 0.85;

      for (const s of this.segments) {
        const proj = projectPointOnSegment(x, y, s.a.x, s.a.y, s.b.x, s.b.y);
        if (proj.dist < bestSegDist) {
          bestSegDist = proj.dist;
          bestSeg = s;
          bestProj = proj;
        }
      }

      if (bestSeg && bestProj) {
        return {
          kind: 'segment',
          segment: bestSeg,
          x: bestProj.x,
          y: bestProj.y,
          t: bestProj.t
        };
      }

      return null;
    }

    splitSegmentAt(seg, x, y) {
      const idx = this.segments.indexOf(seg);
      if (idx === -1) return null;
      const midNode = this.createNode(x, y, false, false);
      this.segments.splice(idx, 1);
      this.createSegment(seg.a, midNode, seg.type);
      this.createSegment(midNode, seg.b, seg.type);
      return midNode;
    }

    materializeSnap(snap) {
      if (!snap) return null;
      if (snap.kind === 'node') return snap.node;
      if (snap.kind === 'segment') {
        if (snap.t < 0.12) return snap.segment.a;
        if (snap.t > 0.88) return snap.segment.b;
        return this.splitSegmentAt(snap.segment, snap.x, snap.y);
      }
      return null;
    }

    addThread(snapA, snapB, type = 'sticky') {
      const nodeA = this.materializeSnap(snapA);
      const nodeB = this.materializeSnap(snapB);
      if (!nodeA || !nodeB || nodeA === nodeB) {
        return { segments: [], length: 0 };
      }

      const totalLen = dist(nodeA.x, nodeA.y, nodeB.x, nodeB.y);
      if (totalLen < 18) return { segments: [], length: 0 };

      // Detect intersections with existing segments so threads weld into a real web
      const intersections = [];
      for (const s of [...this.segments]) {
        if (s.a === nodeA || s.b === nodeA || s.a === nodeB || s.b === nodeB) continue;
        const hit = segmentIntersection(
          nodeA.x, nodeA.y, nodeB.x, nodeB.y,
          s.a.x, s.a.y, s.b.x, s.b.y
        );
        if (hit) {
          intersections.push({ seg: s, x: hit.x, y: hit.y, t: hit.t });
        }
      }

      intersections.sort((p, q) => p.t - q.t);

      // Build ordered waypoint nodes from nodeA to nodeB
      const waypoints = [nodeA];
      let lastX = nodeA.x;
      let lastY = nodeA.y;

      for (const inter of intersections) {
        if (dist(lastX, lastY, inter.x, inter.y) < 14) continue;
        const weldNode = this.splitSegmentAt(inter.seg, inter.x, inter.y);
        if (weldNode) {
          waypoints.push(weldNode);
          lastX = weldNode.x;
          lastY = weldNode.y;
        }
      }
      waypoints.push(nodeB);

      // Subdivide each span into Verlet particles (~28px apart)
      const created = [];
      const subLen = 28;
      for (let i = 0; i < waypoints.length - 1; i++) {
        const start = waypoints[i];
        const end = waypoints[i + 1];
        const span = dist(start.x, start.y, end.x, end.y);
        const steps = Math.max(1, Math.round(span / subLen));
        let prev = start;

        for (let k = 1; k <= steps; k++) {
          let curr;
          if (k === steps) {
            curr = end;
          } else {
            const frac = k / steps;
            const nx = start.x + (end.x - start.x) * frac;
            const ny = start.y + (end.y - start.y) * frac;
            curr = this.createNode(nx, ny, false, false);
          }
          const seg = this.createSegment(prev, curr, type);
          if (seg) created.push(seg);
          prev = curr;
        }
      }

      return { segments: created, length: totalLen };
    }

    buildStarterWeb() {
      // Create a welcoming starter Y-web with a couple cross threads
      const anchors = this.nodes.filter((n) => n.isAnchor);
      if (anchors.length < 9) return null;

      // Top-left (0) -> Bottom-right (5), Top-right (2) -> Bottom-left (6), Left-mid (8) -> Right-mid (3)
      this.addThread({ kind: 'node', node: anchors[0] }, { kind: 'node', node: anchors[5] }, 'sticky');
      this.addThread({ kind: 'node', node: anchors[2] }, { kind: 'node', node: anchors[6] }, 'sticky');
      this.addThread({ kind: 'node', node: anchors[8] }, { kind: 'node', node: anchors[3] }, 'sticky');

      // Find node closest to center for spider's starting perch
      const cx = this.width * 0.5;
      const cy = this.height * 0.44;
      let best = anchors[1];
      let bestD = Infinity;
      for (const n of this.nodes) {
        if (n.isAnchor) continue;
        const d = dist(n.x, n.y, cx, cy);
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    }

    cutAlongLine(x1, y1, x2, y2) {
      const removed = [];
      for (let i = this.segments.length - 1; i >= 0; i--) {
        const s = this.segments[i];
        const hit = segmentIntersection(x1, y1, x2, y2, s.a.x, s.a.y, s.b.x, s.b.y);
        if (hit) {
          this.segments.splice(i, 1);
          removed.push({ seg: s, x: hit.x, y: hit.y });
        }
      }
      if (removed.length > 0) {
        this.pruneOrphanNodes();
      }
      return removed;
    }

    removeSegment(seg) {
      const idx = this.segments.indexOf(seg);
      if (idx !== -1) {
        this.segments.splice(idx, 1);
        if (this.onSegmentBroken) {
          this.onSegmentBroken(seg);
        }
      }
    }

    hasSegment(a, b) {
      if (!a || !b) return false;
      return this.segments.some(
        (s) => (s.a === a && s.b === b) || (s.a === b && s.b === a)
      );
    }

    hasAnySegment(node) {
      if (!node) return false;
      return this.segments.some((s) => s.a === node || s.b === node);
    }

    pruneOrphanNodes() {
      const connected = new Set();
      for (const s of this.segments) {
        connected.add(s.a);
        connected.add(s.b);
      }
      this.nodes = this.nodes.filter(
        (n) => n.isAnchor || n.pinned || n === this.protectedNode || connected.has(n)
      );
    }

    step(timeSec) {
      const wind =
        Math.sin(timeSec * 1.1) * 0.014 +
        Math.sin(timeSec * 2.7) * 0.008 +
        this.windGust;

      // 1. Verlet integration
      for (const n of this.nodes) {
        if (n.pinned) continue;
        if (n === this.protectedNode && !this.hasAnySegment(n)) {
          n.oldX = n.x;
          n.oldY = n.y;
          continue;
        }
        const vx = (n.x - n.oldX) * this.damping;
        const vy = (n.y - n.oldY) * this.damping;
        n.oldX = n.x;
        n.oldY = n.y;
        n.x += vx + wind;
        n.y += vy + this.gravity;

        // Keep inside frame softly
        if (n.x < 10) n.x = 10;
        if (n.x > this.width - 10) n.x = this.width - 10;
        if (n.y < 70) n.y = 70;
        if (n.y > this.height - 70) n.y = this.height - 70;
      }

      // 2. Distance constraints
      const toBreak = [];
      for (let iter = 0; iter < this.iterations; iter++) {
        for (const s of this.segments) {
          const dx = s.b.x - s.a.x;
          const dy = s.b.y - s.a.y;
          const d = Math.hypot(dx, dy) || 0.0001;
          const ratio = d / s.restLen;

          if (iter === 0) {
            s.strain = Math.max(0, ratio - 1);
            if (ratio > s.maxStretch) {
              toBreak.push(s);
              continue;
            }
          }

          const diff = (d - s.restLen) / d;
          const corr = diff * s.stiffness;

          if (!s.a.pinned && !s.b.pinned) {
            const ox = dx * 0.5 * corr;
            const oy = dy * 0.5 * corr;
            s.a.x += ox;
            s.a.y += oy;
            s.b.x -= ox;
            s.b.y -= oy;
          } else if (!s.a.pinned) {
            s.a.x += dx * corr;
            s.a.y += dy * corr;
          } else if (!s.b.pinned) {
            s.b.x -= dx * corr;
            s.b.y -= dy * corr;
          }
        }
      }

      if (toBreak.length > 0) {
        for (const seg of toBreak) {
          this.removeSegment(seg);
        }
        this.pruneOrphanNodes();
      }
    }

    // Find closest segment to point (for insect collision)
    findHitSegment(x, y, radius) {
      let best = null;
      let bestDist = radius;
      let bestProj = null;

      for (const s of this.segments) {
        const proj = projectPointOnSegment(x, y, s.a.x, s.a.y, s.b.x, s.b.y);
        if (proj.dist < bestDist) {
          bestDist = proj.dist;
          best = s;
          bestProj = proj;
        }
      }
      return best ? { segment: best, proj: bestProj } : null;
    }

    // Count how many segments are near a point (used for beetle/wasp tangle strength)
    countNearbySegments(x, y, radius) {
      let count = 0;
      for (const s of this.segments) {
        const proj = projectPointOnSegment(x, y, s.a.x, s.a.y, s.b.x, s.b.y);
        if (proj.dist <= radius) count++;
      }
      return count;
    }

    // BFS shortest path over web graph for spider movement
    findShortestPath(startNode, targetNode) {
      if (!startNode || !targetNode) return null;
      if (startNode === targetNode) return [startNode];

      const adj = new Map();
      for (const s of this.segments) {
        if (!adj.has(s.a)) adj.set(s.a, []);
        if (!adj.has(s.b)) adj.set(s.b, []);
        adj.get(s.a).push(s.b);
        adj.get(s.b).push(s.a);
      }

      const queue = [startNode];
      const visited = new Set([startNode]);
      const parent = new Map();

      while (queue.length > 0) {
        const curr = queue.shift();
        if (curr === targetNode) {
          const path = [];
          let p = curr;
          while (p) {
            path.push(p);
            p = parent.get(p);
          }
          return path.reverse();
        }
        const neighbors = adj.get(curr) || [];
        for (const next of neighbors) {
          if (!visited.has(next)) {
            visited.add(next);
            parent.set(next, curr);
            queue.push(next);
          }
        }
      }
      return null;
    }

    findClosestNode(x, y) {
      let best = null;
      let bestD = Infinity;
      for (const n of this.nodes) {
        const d = distSq(x, y, n.x, n.y);
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    }
  }

  global.WebPhysics = WebPhysics;
  global.WebMath = { dist, distSq, projectPointOnSegment, segmentIntersection };
})(window);
