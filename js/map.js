/* 연지 v0.9.6.6 · CORE / MAP: 솜방망이(Capsule) 지도 및 물리 엔진 */
// --- Gentle Physics / Wobble Settling Engine ---
let mapAnimFrame = null;
let mapAnimActive = false;

function startMapPhysics() {
  if (mapAnimActive) return;
  mapAnimActive = true;
  const step = () => {
    const isMap = document.getElementById("view-map")?.classList.contains("active");
    const isGlobal = document.getElementById("view-global")?.classList.contains("active");
    if (!isMap && !isGlobal) {
      mapAnimActive = false;
      mapAnimFrame = null;
      return;
    }
    const t = performance.now() * 0.0022;
    if (isMap) {
      ensureSinglePositions();
      const activeCks = getSingleActiveCks();
      const ids = Array.from(new Set(activeCks.flatMap(c => [c.a, c.m, c.b]).filter(Boolean)));
      ids.forEach((id, i) => {
        const p = singlePositions[id];
        if (!p || p.pinned || (singleDrag.active && singleDrag.nodeId === id)) return;
        if (p.baseX === undefined) { p.baseX = p.x; p.baseY = p.y; }
        p.x = p.baseX + Math.sin(t + i * 1.4) * 5.5;
        p.y = p.baseY + Math.cos(t * 0.9 + i * 1.9) * 4.5;
      });
      drawSingleMap();
    }
    if (isGlobal) {
      ensureGlobalPositions();
      const ids = Object.keys(nodeRegistry);
      ids.forEach((id, i) => {
        const p = nodePositions[id];
        if (!p || p.pinned || (dragState.active && dragState.nodeId === id)) return;
        if (p.baseX === undefined) { p.baseX = p.x; p.baseY = p.y; }
        p.x = p.baseX + Math.sin(t * 0.95 + i * 1.3) * 6.0;
        p.y = p.baseY + Math.cos(t * 0.85 + i * 1.7) * 5.0;
      });
      drawGlobalMap();
    }
    mapAnimFrame = requestAnimationFrame(step);
  };
  mapAnimFrame = requestAnimationFrame(step);
}

function layoutGlobalForceDirected(iterations = 90) {
  const activeIdSet = new Set(ckData.flatMap(c => [c.a, c.m, c.b]).filter(Boolean));
  const ids = Array.from(activeIdSet);
  if (!ids.length) return;
  const W = 760, H = 440;
  const cx = W / 2, cy = H / 2;

  // If only 1 CK exists (3 nodes), lay them out cleanly centered horizontally
  if (ids.length === 3 && ckData.length === 1) {
    const ck0 = ckData[0];
    nodePositions[ck0.a] = { x: 185, y: 225, baseX: 185, baseY: 225, pinned: false, vx: 0, vy: 0 };
    nodePositions[ck0.m] = { x: 380, y: 195, baseX: 380, baseY: 195, pinned: false, vx: 0, vy: 0 };
    nodePositions[ck0.b] = { x: 575, y: 225, baseX: 575, baseY: 225, pinned: false, vx: 0, vy: 0 };
    return;
  }
  // Seed initial positions in a clean multi-ring / golden-angle scatter (NOT a single border ring)
  ids.forEach((id, i) => {
    const cur = nodePositions[id];
    if (!cur || cur.x < 40 || cur.x > W - 40 || cur.y < 40 || cur.y > H - 40) {
      const angle = i * 2.39996323;
      const radius = Math.sqrt((i + 0.5) / ids.length) * 185;
      nodePositions[id] = {
        x: cx + Math.cos(angle) * radius * 1.45,
        y: cy + Math.sin(angle) * radius * 0.85,
        pinned: false,
        vx: 0,
        vy: 0
      };
    } else {
      cur.vx = 0;
      cur.vy = 0;
    }
  });

  const edges = [];
  for (const ck of ckData) {
    if (ck.a && ck.m) edges.push([ck.a, ck.m]);
    if (ck.m && ck.b) edges.push([ck.m, ck.b]);
  }

  for (let iter = 0; iter < iterations; iter++) {
    const temp = 1 - iter / iterations;
    // Repulsion between all nodes
    for (let i = 0; i < ids.length; i++) {
      const a = nodePositions[ids[i]];
      for (let j = i + 1; j < ids.length; j++) {
        const b = nodePositions[ids[j]];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy) || 0.01;
        const minDist = 92;
        if (dist < minDist * 2.2) {
          const force = (minDist * minDist) / (dist * dist) * 1.35;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (!a.pinned) { a.vx -= fx; a.vy -= fy; }
          if (!b.pinned) { b.vx += fx; b.vy += fy; }
        }
      }
    }

    // Spring attraction along CK edges
    for (const [u, v] of edges) {
      const a = nodePositions[u], b = nodePositions[v];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const target = 108;
      const pull = (dist - target) * 0.035;
      const fx = (dx / dist) * pull;
      const fy = (dy / dist) * pull;
      if (!a.pinned) { a.vx += fx; a.vy += fy; }
      if (!b.pinned) { b.vx -= fx; b.vy -= fy; }
    }

    // Gentle center gravity + aspect ratio correction
    for (const id of ids) {
      const p = nodePositions[id];
      if (p.pinned) continue;
      p.vx += (cx - p.x) * 0.012;
      p.vy += (cy - p.y) * 0.018;
      p.vx *= 0.78;
      p.vy *= 0.78;
      const stepCap = 12 * Math.max(0.15, temp);
      p.x += Math.max(-stepCap, Math.min(stepCap, p.vx));
      p.y += Math.max(-stepCap, Math.min(stepCap, p.vy));
      p.x = Math.max(62, Math.min(W - 62, p.x));
      p.y = Math.max(54, Math.min(H - 64, p.y));
    }
  }
}

function ensureGlobalPositions() {
  const activeIdSet = new Set(ckData.flatMap(c => [c.a, c.m, c.b]).filter(Boolean));
  const ids = Array.from(activeIdSet);
  const needsInit = ids.some(id => !nodePositions[id] || nodePositions[id].x < 60 || nodePositions[id].x > 700 || nodePositions[id].y < 55 || nodePositions[id].y > 385);
  if (needsInit) {
    layoutGlobalForceDirected(110);
  }
}

function resetGlobalLayout() {
  nodePositions = {};
  layoutGlobalForceDirected(140);
  saveState();
  drawGlobalMap();
  toast("전체 지도 배치가 네트워크 형태로 재정렬되었습니다.");
}

function toggleCapsules() {
  showCapsules = !showCapsules;
  drawGlobalMap();
}

// Draw a rounded 솜방망이 (capsule / pill) wrapping A -> M -> B
function drawCottonSwabCapsule(ctx, pA, pM, pB, style, radius = 38, labelText = "") {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Outer crisp border around the whole 솜방망이 perimeter
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = radius * 2 + 6;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pM.x, pM.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();

  // Inner dark cushion backing to separate border cleanly
  ctx.strokeStyle = "#0e172e";
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pM.x, pM.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();

  // Tinted 솜방망이 fill cushion
  ctx.strokeStyle = style.fill;
  ctx.lineWidth = radius * 2 - 2;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pM.x, pM.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();

  // Dashed center guide line
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pM.x, pM.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Optional capsule label pill near midpoint M
  if (labelText) {
    const lx = pM.x;
    const ly = pM.y - radius - 14;
    ctx.font = "600 11px sans-serif";
    const tw = Math.min(200, ctx.measureText(labelText).width + 16);
    ctx.fillStyle = "rgba(11, 16, 32, 0.88)";
    ctx.strokeStyle = style.stroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx - tw / 2, ly - 10, tw, 20, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = style.label;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, lx, ly);
  }
  ctx.restore();
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

let singleExpandedCks = new Set();
let singlePositions = {};
let singleDrag = { active: false, nodeId: null, moved: false, startX: 0, startY: 0 };
let singleHover = { nodeId: null, ckIdx: -1 };
let globalHover = { nodeId: null, ckIdx: -1 };

function openCurrentStory() {
  if (ckData.length) { switchView("story"); renderStory(); }
}

function resetSingleExpansion() {
  singleExpandedCks = new Set();
  singlePositions = {};
  singleHover = { nodeId: null, ckIdx: -1 };
}

function collapseSingleMap() {
  resetSingleExpansion();
  drawSingleMap();
  toast("단일 구간이 초기화되었습니다.");
}

function unpinSingleNodes() {
  Object.values(singlePositions).forEach(p => { p.pinned = false; });
  singlePositions = {};
  ensureSinglePositions();
  drawSingleMap();
  toast("단일 지도 핀 고정이 해제되었습니다.");
}

function unpinGlobalNodes() {
  Object.values(nodePositions).forEach(p => { p.pinned = false; });
  saveState();
  drawGlobalMap();