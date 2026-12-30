/* 연지 v0.9.6.6 · CORE / MAP: 솜방망이(Capsule) 지도 및 물리 엔진 */
// --- Gentle Physics / Wobble Settling Engine ---
let mapAnimFrame = null;
let mapAnimActive = false;

function renderVault() {
  const items = ckData.filter(c => vaultIds.has(c.id));
  document.getElementById("vaultListContainer").innerHTML = items.length
    ? items.map(ck => {
        const idx = ckData.findIndex(x => x.id === ck.id);
        return `<div class="list-row">
          <div class="list-main" onclick="currentIdx=${idx}; switchView('story'); renderStory();">
            <strong>${getNodeDisp(ck.a)} — ★ ${getNodeDisp(ck.m)} — ${getNodeDisp(ck.b)}</strong>
            <span class="list-hook">${ck.hook || ""}</span>
          </div>
          <button class="btn" onclick="toggleVault('${ck.id}')">제거</button>
        </div>`;
      }).join("")
    : `<div class="muted">창고에 담긴 CK가 없습니다.</div>`;

  if (typeof syncVaultBadge === "function") syncVaultBadge(items.length);
}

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
  toast("전체 지도 핀 고정이 해제되었습니다.");
}

function getSingleActiveCks() {
  const base = ckData[currentIdx];
  if (!base) return [];
  const list = [base];
  for (const id of singleExpandedCks) {
    const found = ckData.find(c => c.id === id);
    if (found && !list.some(x => x.id === found.id)) list.push(found);
  }
  return list;
}

function ensureSinglePositions() {
  const base = ckData[currentIdx];
  if (!base) return;
  const activeCks = getSingleActiveCks();
  const ids = Array.from(new Set(activeCks.flatMap(c => [c.a, c.m, c.b]).filter(Boolean)));
  const defaults = {
    [base.a]: { x: 170, y: 230 },
    [base.m]: { x: 390, y: 170 },
    [base.b]: { x: 600, y: 250 }
  };
  let extraIdx = 0;
  for (const id of ids) {
    if (!singlePositions[id]) {
      if (defaults[id]) {
        singlePositions[id] = { ...defaults[id], pinned: false };
      } else {
        const angle = extraIdx * 1.35 + 0.4;
        const rad = 115 + (extraIdx % 2) * 45;
        singlePositions[id] = {
          x: Math.max(85, Math.min(675, 390 + Math.cos(angle) * rad * 1.35)),
          y: Math.max(85, Math.min(355, 220 + Math.sin(angle) * rad * 0.72)),
          pinned: false
        };
        extraIdx++;
      }
    }
  }
}

function updateSingleHoverPanel() {
  const el = document.getElementById("singleHoverInfo");
  if (!el) return;
  const activeCks = getSingleActiveCks();
  const ck = singleHover.ckIdx >= 0 ? activeCks[singleHover.ckIdx] : activeCks[0];
  if (!ck) return;
  const relatedCount = singleHover.nodeId
    ? ckData.filter(c => c.a === singleHover.nodeId || c.m === singleHover.nodeId || c.b === singleHover.nodeId).length
    : 0;
  el.innerHTML = `
    <strong>선택 예정 CK</strong><br />
    <div style="margin-top:4px; color:#93c5fd; font-weight:700;">
      ${getNodeDisp(ck.a)} — ★ ${getNodeDisp(ck.m)} — ${getNodeDisp(ck.b)}
    </div>
    <div class="muted" style="margin-top:4px;">${ck.hook || ""}</div>
    ${singleHover.nodeId ? `<div style="margin-top:6px; color:#6ee7b7;">호버 노드: ${getNodeDisp(singleHover.nodeId)} (연결 ${relatedCount}건)</div>` : ""}
  `;
}

function drawSingleMap() {
  const canvas = document.getElementById("singleCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const base = ckData[currentIdx];
  if (!base) return;
  ensureSinglePositions();
  const activeCks = getSingleActiveCks();
  const counts = getNodeCounts();
  const ids = Array.from(new Set(activeCks.flatMap(c => [c.a, c.m, c.b]).filter(Boolean)));

  // 1. Capsules
  activeCks.forEach((ck, i) => {
    const pA = singlePositions[ck.a], pM = singlePositions[ck.m], pB = singlePositions[ck.b];
    if (!pA || !pM || !pB) return;
    const isHovered = singleHover.ckIdx === i;
    const baseStyle = CAPSULE_COLORS[(currentIdx + i) % CAPSULE_COLORS.length];
    const style = isHovered
      ? { stroke: "#fbbf24", fill: "rgba(251, 191, 36, 0.24)", label: "#fde68a" }
      : baseStyle;
    const radius = i === 0 ? 50 : 34;
    const lbl = isHovered ? `▶ ${getNodeDisp(ck.a)}—★${getNodeDisp(ck.m)}—${getNodeDisp(ck.b)}` : "";
    drawCottonSwabCapsule(ctx, pA, pM, pB, style, radius, lbl);
  });

  // 2. Spine lines
  ctx.strokeStyle = "rgba(241, 245, 249, 0.92)";
  ctx.lineWidth = 3.8;
  for (const ck of activeCks) {
    const pA = singlePositions[ck.a], pM = singlePositions[ck.m], pB = singlePositions[ck.b];
    if (pA && pM) { ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pM.x, pM.y); ctx.stroke(); }
    if (pM && pB) { ctx.beginPath(); ctx.moveTo(pM.x, pM.y); ctx.lineTo(pB.x, pB.y); ctx.stroke(); }
  }

  // 3. Nodes + v0.7.5-style expansion badge (+N)
  for (const id of ids) {
    const p = singlePositions[id];
    if (!p) continue;
    const isBridge = id === base.m;
    const isHovered = singleHover.nodeId === id;
    const c = counts[id] || 1;
    const r = (isBridge ? 31 : 26) + (isHovered ? 4 : 0);
    ctx.fillStyle = isBridge ? "#34d399" : "#60a5fa";
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isHovered ? "#ffffff" : (p.pinned ? "#fbbf24" : "#081124");
    ctx.lineWidth = isHovered || p.pinned ? 3.2 : 2.2;
    ctx.stroke();

    ctx.fillStyle = "#081124";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${c}건`, p.x, p.y);

    const extraCks = ckData.filter(x => (x.a === id || x.m === id || x.b === id) && !activeCks.some(a => a.id === x.id)).length;
    if (extraCks > 0) {
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.roundRect(p.x + r - 6, p.y - r - 10, 34, 18, 9); ctx.fill();
      ctx.fillStyle = "#081124";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(`+${extraCks}`, p.x + r + 11, p.y - r - 1);
    }

    const label = (p.pinned ? "📌 " : "") + (isBridge ? "★ " : "") + getNodeDisp(id);
    ctx.font = "bold 12px sans-serif";
    const tw = ctx.measureText(label).width + 18;
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y + r + 7, tw, 22, 11); ctx.fill();
    ctx.strokeStyle = isHovered ? "#fbbf24" : "rgba(148,163,184,0.45)";
    ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#eef2ff";
    ctx.fillText(label, p.x, p.y + r + 18);
  }
  updateSingleHoverPanel();
}

function drawGlobalMap() {
  ensureGlobalPositions();
  const canvas = document.getElementById("globalCanvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const activeIdSet = new Set(ckData.flatMap(c => [c.a, c.m, c.b]).filter(Boolean));
  const ids = Array.from(activeIdSet);
  const counts = getNodeCounts();
  document.getElementById("globalStats").textContent = `노드 ${ids.length}개 · CK ${ckData.length}개`;

  // 1. Draw 솜방망이 capsules for each CK
  if (showCapsules) {
    ckData.forEach((ck, i) => {
      const pA = nodePositions[ck.a], pM = nodePositions[ck.m], pB = nodePositions[ck.b];
      if (!pA || !pM || !pB) return;
      const isHovered = globalHover.ckIdx === i;
      const baseCol = CAPSULE_COLORS[i % CAPSULE_COLORS.length];
      const style = isHovered
        ? { stroke: "#fbbf24", fill: "rgba(251, 191, 36, 0.22)", label: "#fde68a" }
        : { stroke: baseCol.stroke, fill: "rgba(96, 165, 250, 0.05)", label: baseCol.label };
      const shortLabel = isHovered ? `${getNodeDisp(ck.a)}—★${getNodeDisp(ck.m)}—${getNodeDisp(ck.b)}` : "";
      drawCottonSwabCapsule(ctx, pA, pM, pB, style, isHovered ? 28 : 22, shortLabel);
    });
  }

  // 2. Draw spine edges
  ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
  ctx.lineWidth = 2;
  for (const ck of ckData) {
    const pA = nodePositions[ck.a], pM = nodePositions[ck.m], pB = nodePositions[ck.b];
    if (pA && pM) { ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pM.x, pM.y); ctx.stroke(); }
    if (pM && pB) { ctx.beginPath(); ctx.moveTo(pM.x, pM.y); ctx.lineTo(pB.x, pB.y); ctx.stroke(); }
  }

  // 3. Draw nodes with count and pin indicator
  for (const id of ids) {
    const p = nodePositions[id];
    if (!p) continue;
    const c = counts[id] || 0;
    const r = Math.min(26, 17 + c * 2);
    ctx.fillStyle = c >= 2 ? "#34d399" : "#60a5fa";
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.pinned ? "#fbbf24" : "#081124";
    ctx.lineWidth = p.pinned ? 3 : 2;
    ctx.stroke();

    ctx.fillStyle = "#081124";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(c), p.x, p.y);

    // Node name label
    const label = (p.pinned ? "📌 " : "") + getNodeDisp(id);
    ctx.font = "600 12px sans-serif";
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = "rgba(11, 16, 32, 0.9)";
    ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y + r + 5, tw, 20, 10); ctx.fill();
    ctx.strokeStyle = "rgba(148,163,184,0.35)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#eef2ff";
    ctx.fillText(label, p.x, p.y + r + 15);
  }
}

function getCanvasCoords(canvas, evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (canvas.width / rect.width),
    y: (evt.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function findNodeAt(x, y) {
  const ids = Object.keys(nodeRegistry);
  const counts = getNodeCounts();
  for (const id of ids) {
    const p = nodePositions[id];
    if (!p) continue;
    const r = Math.min(26, 17 + (counts[id] || 0) * 2) + 4;
    if (Math.hypot(x - p.x, y - p.y) <= r) return id;
  }
  return null;
}

function setupCanvasInteractions() {
  const sc = document.getElementById("singleCanvas");
  sc.addEventListener("pointerdown", e => {
    const { x, y } = getCanvasCoords(sc, e);
    const ids = Array.from(new Set(getSingleActiveCks().flatMap(c => [c.a, c.m, c.b]).filter(Boolean)));
    const hit = ids.find(id => singlePositions[id] && Math.hypot(x - singlePositions[id].x, y - singlePositions[id].y) <= 34);
    if (hit) {
      singleDrag = { active: true, nodeId: hit, moved: false, startX: x, startY: y };
      sc.setPointerCapture(e.pointerId);
    }
  });
  sc.addEventListener("pointermove", e => {
    if (!singleDrag.active || !singleDrag.nodeId) return;
    const { x, y } = getCanvasCoords(sc, e);
    if (Math.hypot(x - singleDrag.startX, y - singleDrag.startY) > 4) singleDrag.moved = true;
    singlePositions[singleDrag.nodeId].x = Math.max(55, Math.min(sc.width - 55, x));
    singlePositions[singleDrag.nodeId].y = Math.max(55, Math.min(sc.height - 55, y));
    singlePositions[singleDrag.nodeId].baseX = singlePositions[singleDrag.nodeId].x;
    singlePositions[singleDrag.nodeId].baseY = singlePositions[singleDrag.nodeId].y;
    singlePositions[singleDrag.nodeId].pinned = true;
    drawSingleMap();
  });
  sc.addEventListener("pointerup", e => {
    if (singleDrag.active) {
      const hit = singleDrag.nodeId;
      const moved = singleDrag.moved;
      singleDrag = { active: false, nodeId: null, moved: false, startX: 0, startY: 0 };
      if (!moved && hit) {
        const related = ckData.filter(c => c.a === hit || c.m === hit || c.b === hit);
        const unexpanded = related.filter(c => c.id !== ckData[currentIdx]?.id && !singleExpandedCks.has(c.id));
        if (unexpanded.length) {
          unexpanded.forEach(c => singleExpandedCks.add(c.id));
          drawSingleMap();
          toast(`${getNodeDisp(hit)} 연결 솜방망이 ${unexpanded.length}개 확장됨`);
        } else {
          toast(`${getNodeDisp(hit)}에 추가로 펼칠 연결이 없습니다. (더블클릭 → 스토리)`);
        }
      }
      return;
    }
    // Single click on 솜방망이 capsule -> jump directly to story view
    const { x, y } = getCanvasCoords(sc, e);
    const activeCks = getSingleActiveCks();
    for (let i = activeCks.length - 1; i >= 0; i--) {
      const ck = activeCks[i];
      const pA = singlePositions[ck.a], pM = singlePositions[ck.m], pB = singlePositions[ck.b];
      if (!pA || !pM || !pB) continue;
      const hitRadius = i === 0 ? 52 : 36;
      const d1 = distToSegment(x, y, pA.x, pA.y, pM.x, pM.y);
      const d2 = distToSegment(x, y, pM.x, pM.y, pB.x, pB.y);
      if (Math.min(d1, d2) <= hitRadius) {
        const targetIdx = ckData.findIndex(c => c.id === ck.id);
        if (targetIdx !== -1) {
          currentIdx = targetIdx;
          saveState();
          switchView("story");
          renderStory();
        }
        return;
      }
    }
  });
  sc.addEventListener("dblclick", () => openCurrentStory());

  const gc = document.getElementById("globalCanvas");
  gc.addEventListener("pointerdown", e => {
    const { x, y } = getCanvasCoords(gc, e);
    const hit = findNodeAt(x, y);
    if (hit) {
      dragState = { active: true, nodeId: hit, moved: false, startX: x, startY: y };
      gc.setPointerCapture(e.pointerId);
    }
  });

  gc.addEventListener("pointermove", e => {
    if (!dragState.active || !dragState.nodeId) return;
    const { x, y } = getCanvasCoords(gc, e);
    if (Math.hypot(x - dragState.startX, y - dragState.startY) > 4) dragState.moved = true;
    nodePositions[dragState.nodeId].x = Math.max(40, Math.min(gc.width - 40, x));
    nodePositions[dragState.nodeId].y = Math.max(40, Math.min(gc.height - 40, y));
    nodePositions[dragState.nodeId].baseX = nodePositions[dragState.nodeId].x;
    nodePositions[dragState.nodeId].baseY = nodePositions[dragState.nodeId].y;
    nodePositions[dragState.nodeId].pinned = true;
    drawGlobalMap();
  });

  gc.addEventListener("pointerup", e => {
    if (dragState.active) {
      if (dragState.moved) saveState();
      dragState.active = false;
      dragState.nodeId = null;
      return;
    }
    // Not dragging a node -> check capsule click to open story
    const { x, y } = getCanvasCoords(gc, e);
    for (let i = ckData.length - 1; i >= 0; i--) {
      const ck = ckData[i];
      const pA = nodePositions[ck.a], pM = nodePositions[ck.m], pB = nodePositions[ck.b];
      if (!pA || !pM || !pB) continue;
      const d1 = distToSegment(x, y, pA.x, pA.y, pM.x, pM.y);
      const d2 = distToSegment(x, y, pM.x, pM.y, pB.x, pB.y);
      if (Math.min(d1, d2) <= 32) {
        currentIdx = i;
        saveState();
        switchView("story");
        renderStory();
        return;
      }
    }
  });

  gc.addEventListener("dblclick", e => {
    const { x, y } = getCanvasCoords(gc, e);
    const hit = findNodeAt(x, y);
    if (hit && nodePositions[hit]) {
      nodePositions[hit].pinned = !nodePositions[hit].pinned;
      saveState();
      drawGlobalMap();
      toast(`${getNodeDisp(hit)} 핀 ${nodePositions[hit].pinned ? "고정됨" : "해제됨"}`);
    }
  });

  // Mouse hover for Single Canvas
  sc.addEventListener("pointermove", e => {
    if (singleDrag.active) return;
    const { x, y } = getCanvasCoords(sc, e);
    const activeCks = getSingleActiveCks();
    const ids = Array.from(new Set(activeCks.flatMap(c => [c.a, c.m, c.b]).filter(Boolean)));
    const hitNode = ids.find(id => singlePositions[id] && Math.hypot(x - singlePositions[id].x, y - singlePositions[id].y) <= 32) || null;
    let hitCk = -1;
    for (let i = activeCks.length - 1; i >= 0; i--) {
      const ck = activeCks[i];
      const pA = singlePositions[ck.a], pM = singlePositions[ck.m], pB = singlePositions[ck.b];
      if (!pA || !pM || !pB) continue;
      if (Math.min(distToSegment(x, y, pA.x, pA.y, pM.x, pM.y), distToSegment(x, y, pM.x, pM.y, pB.x, pB.y)) <= 30) {
        hitCk = i; break;
      }
    }
    if (hitNode !== singleHover.nodeId || hitCk !== singleHover.ckIdx) {
      singleHover = { nodeId: hitNode, ckIdx: hitCk };
      sc.style.cursor = hitNode ? "grab" : (hitCk >= 0 ? "pointer" : "grab");
      drawSingleMap();
    }
  });
  sc.addEventListener("pointerleave", () => {
    singleHover = { nodeId: null, ckIdx: -1 };
    drawSingleMap();
  });

  // Mouse hover for Global Canvas
  gc.addEventListener("pointermove", e => {
    if (dragState.active) return;
    const { x, y } = getCanvasCoords(gc, e);
    const hitNode = findNodeAt(x, y);
    let hitCk = -1;
    for (let i = ckData.length - 1; i >= 0; i--) {
      const ck = ckData[i];
      const pA = nodePositions[ck.a], pM = nodePositions[ck.m], pB = nodePositions[ck.b];
      if (!pA || !pM || !pB) continue;
      if (Math.min(distToSegment(x, y, pA.x, pA.y, pM.x, pM.y), distToSegment(x, y, pM.x, pM.y, pB.x, pB.y)) <= 30) {
        hitCk = i; break;
      }
    }
    if (hitNode !== globalHover.nodeId || hitCk !== globalHover.ckIdx) {
      globalHover = { nodeId: hitNode, ckIdx: hitCk };
      gc.style.cursor = hitNode ? "grab" : (hitCk >= 0 ? "pointer" : "grab");
      drawGlobalMap();
      const el = document.getElementById("globalHoverInfo");
      if (el) {
        if (hitNode) {
          const cnt = ckData.filter(c => c.a === hitNode || c.m === hitNode || c.b === hitNode).length;
          el.innerHTML = `<strong>노드 호버</strong><br /><span style="color:#6ee7b7; font-weight:700;">${getNodeDisp(hitNode)}</span> · 연결 ${cnt}건`;
        } else if (hitCk >= 0) {
          const ck = ckData[hitCk];
          el.innerHTML = `<strong>솜방망이 호버</strong><br /><span style="color:#fde68a; font-weight:700;">${getNodeDisp(ck.a)}—★${getNodeDisp(ck.m)}—${getNodeDisp(ck.b)}</span><div class="muted">${ck.hook || ""}</div>`;
        } else {
          el.innerHTML = `<strong>호버 정보</strong><br /><span class="muted">마우스를 노드나 캡슐 위에 올려보세요.</span>`;
        }
      }
    }
  });
  gc.addEventListener("pointerleave", () => {
    globalHover = { nodeId: null, ckIdx: -1 };
    drawGlobalMap();
  });
}

/* --- Views --- */
function switchView(view) {
  if (quizFlipTimer) { clearTimeout(quizFlipTimer); quizFlipTimer = null; }
  if (view === "quiz") {
    quizFlipped = false;
    const card = document.getElementById("quizFlipCard");
    if (card) card.classList.remove("is-flipped");
    const mEl = document.getElementById("quizM");
    if (mEl) { mEl.textContent = "?"; mEl.classList.remove("revealed"); }
  }
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  document.querySelectorAll(".view-section").forEach(s => s.classList.toggle("active", s.id === "view-" + view));
  if (view === "map") { drawSingleMap(); startMapPhysics(); }
  if (view === "global") { drawGlobalMap(); startMapPhysics(); }
}
function prevCk() { if (!ckData.length) return; currentIdx = (currentIdx - 1 + ckData.length) % ckData.length; saveState(); renderAll(); }
function nextCk() { if (!ckData.length) return; currentIdx = (currentIdx + 1) % ckData.length; saveState(); renderAll(); }
function toggleHint() {
  const el = document.getElementById("quizHintBox");
  const ck = ckData[currentIdx];
  el.textContent = ck?.hint ? `힌트: ${ck.hint}` : "등록된 힌트가 없습니다.";
  el.style.display = el.style.display === "none" ? "block" : "none";
}
function revealBridge() { switchView("story"); }
function setListSort(mode) { listSort = mode; renderList(); }
function setDomainSort(mode) { domainSort = mode; renderDomains(); }
function clearDomainFilter() { domainFilter = null; authorFilter = null; renderList(); }
function filterByAuthor(authorName) {
  authorFilter = authorName;
  domainFilter = null;
  switchView("list");
  renderList();
  toast(`${authorName} 님이 등록한 CK 리스트를 표시합니다.`);
}

let quizFlipped = false;
let quizFlipTimer = null;
function flipQuizBridge() {
  const ck = ckData[currentIdx];
  if (!ck) return;
  if (quizFlipTimer) {
    clearTimeout(quizFlipTimer);
    quizFlipTimer = null;
  }
  quizFlipped = true;
  const card = document.getElementById("quizFlipCard");
  const mEl = document.getElementById("quizM");
  if (card) card.classList.add("is-flipped");
  if (mEl) {
    mEl.textContent = `★ ${getNodeDisp(ck.m)}`;
    mEl.classList.add("revealed");
  }
  quizFlipTimer = setTimeout(() => {
    quizFlipTimer = null;
    switchView("story");
    renderStory();
  }, 620);
}

function renderQuiz() {
  const ck = ckData[currentIdx];
  if (quizFlipTimer) { clearTimeout(quizFlipTimer); quizFlipTimer = null; }
  quizFlipped = false;
  document.getElementById("vaultCount").textContent = vaultIds.size;
  if (!ck) return;
  document.getElementById("introText").textContent = "카드를 클릭하면 환승역과 한 줄 결말이 공개됩니다";
  document.getElementById("quizCounter").textContent = `${currentIdx + 1} / ${ckData.length}`;
  document.getElementById("quizA").textContent = getNodeDisp(ck.a);
  document.getElementById("quizB").textContent = getNodeDisp(ck.b);
  const card = document.getElementById("quizFlipCard");
  if (card) card.classList.remove("is-flipped");
  const mEl = document.getElementById("quizM");
  mEl.textContent = "?";
  mEl.classList.remove("revealed");
  document.getElementById("quizBackRoute").textContent = `${getNodeDisp(ck.a)} — ★ ${getNodeDisp(ck.m)} — ${getNodeDisp(ck.b)}`;
  document.getElementById("quizBackHook").textContent = ck.hook || "";
  document.getElementById("quizHintBox").style.display = "none";
}

function renderStory() {
  const ck = ckData[currentIdx];
  const panel = document.getElementById("storyPanel");
  if (!ck) { panel.innerHTML = "표시할 CK가 없습니다."; return; }
  const inVault = vaultIds.has(ck.id);
  const authorProfile = profiles[ck.author_id];
  const lv = authorProfile ? (authorProfile.level || 1) : (ck.author_level || 1);
  const authorBadge = `<span class="pill level">${getLevelLabel(lv)}</span>` +
    (authorProfile ? ` <span class="pill ${authorProfile.verified ? "verified" : "unverified"}">${authorProfile.verified ? "인증" : "미인증"}</span>` : "");
  const wikiUrl = (label) => `https://${currentLang === "en" ? "en" : (currentLang === "ja" ? "ja" : "ko")}.wikipedia.org/wiki/${encodeURIComponent(label)}`;
  const makeNodePill = (nodeId, isBridge = false) => {
    const label = getNodeDisp(nodeId);
    return `<span class="story-node-pill${isBridge ? " bridge" : ""}">${isBridge ? "★ " : ""}${label} <a class="wiki-link" href="${wikiUrl(label)}" target="_blank" rel="noopener noreferrer" title="${label} 위키백과">[W]</a></span>`;
  };
  panel.innerHTML = `
    <div class="row-actions" style="justify-content:space-between;">
      <div class="story-route-row">
        ${makeNodePill(ck.a, false)}
        <span class="muted" style="font-weight:700;">—</span>
        ${makeNodePill(ck.m, true)}
        <span class="muted" style="font-weight:700;">—</span>
        ${makeNodePill(ck.b, false)}
      </div>
      <div class="row-actions">
        <button class="btn" onclick="voteCk('${ck.id}', 1)">👍 ${ck.likes || 0}</button>
        <button class="btn" onclick="voteCk('${ck.id}', -1)">👎 ${ck.dislikes || 0}</button>
        <button class="btn" onclick="toggleVault('${ck.id}')">${inVault ? "창고에 있음" : "창고 담기"}</button>
        <button class="btn${canEditCk(ck) ? "" : " btn-locked"}" onclick="openAddModal('${ck.id}')" title="${!getCurrentUser() ? "로그인이 필요합니다" : (canEditCk(ck) ? "CK 수정" : "작성자 본인 또는 관리자(Lv.4)만 수정 가능")}">수정</button>
        <button class="btn btn-danger${canEditCk(ck) ? "" : " btn-locked"}" onclick="deleteCk('${ck.id}')" title="${!getCurrentUser() ? "로그인이 필요합니다" : (canEditCk(ck) ? "CK 삭제" : "작성자 본인 또는 관리자(Lv.4)만 삭제 가능")}">삭제</button>
      </div>
    </div>
    <div class="story-conclusion-box"><span>⚡</span><span>${ck.hook || ""}</span></div>
    <div class="story-box">${ck.story || ""}</div>
    <div class="muted" style="margin-top:10px; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
      작성자: <button class="btn" style="padding:2px 8px;font-size:0.8rem;" onclick="filterByAuthor('${(ck.author || "익명").replace(/'/g, "\\'")}')"><strong>${ck.author || "익명"}</strong></button> ${authorBadge}
    </div>
  `;
  document.getElementById("commentList").innerHTML = (ck.comments || []).map(c =>
    `<div class="list-row"><div><strong>${c.author}</strong> <span class="pill level">${getLevelLabel(c.author_level || 1)}</span> <span class="muted" style="margin-left:6px;">${c.text}</span></div></div>`
  ).join("") || `<div class="muted">아직 댓글이 없습니다.</div>`;
}

function renderList() {
  const items = ckData
    .filter(c => (!domainFilter || c.a === domainFilter || c.m === domainFilter || c.b === domainFilter) && (!authorFilter || (c.author || "익명") === authorFilter))
    .slice()
    .sort((a, b) => listSort === "popular" ? ((b.likes || 0) - (b.dislikes || 0)) - ((a.likes || 0) - (a.dislikes || 0)) : 0);
  document.getElementById("listFilterLabel").textContent = authorFilter
    ? `CK 리스트 · 작성자: ${authorFilter} (${items.length}건)`
    : (domainFilter ? `CK 리스트 · 역 필터: ${getNodeDisp(domainFilter)} (${items.length}건)` : `CK 리스트 (${items.length}건)`);
  document.getElementById("ckListContainer").innerHTML = items.map(ck => {
    const idx = ckData.findIndex(x => x.id === ck.id);
    return `<div class="list-row">
      <div class="list-main" onclick="currentIdx=${idx}; switchView('story'); renderStory();">
        <strong style="white-space:nowrap;">${getNodeDisp(ck.a)} — ★ ${getNodeDisp(ck.m)} — ${getNodeDisp(ck.b)}</strong>
        <span class="list-hook">${ck.hook || ""}</span>
      </div>
      <div class="row-actions" style="flex-shrink:0;">
        <span class="muted">👍 ${ck.likes || 0}</span>
        <button class="btn" onclick="toggleVault('${ck.id}')">${vaultIds.has(ck.id) ? "★" : "☆"}</button>
        <button class="btn" onclick="currentIdx=${idx}; resetSingleExpansion(); switchView('map'); drawSingleMap();">지도뷰</button>
        <button class="btn" onclick="currentIdx=${idx}; switchView('story'); renderStory();">열기</button>
      </div>
    </div>`;
  }).join("");
}

function renderDomains() {
  const counts = getNodeCounts();
  for (const n of Object.values(nodeRegistry)) ensureNodeTaxonomy(n);
  const allIds = Object.keys(nodeRegistry);
  const detachedTotal = allIds.filter(id => (counts[id] || 0) === 0).length;
  const canDeleteDetached = isAdminUser();
  const ids = allIds
    .filter(id => {
      const n = nodeRegistry[id];
      const cnt = counts[id] || 0;
      if (nodeConnFilter === "connected" && cnt === 0) return false;
      if (nodeConnFilter === "detached" && cnt > 0) return false;
      if (bookDomainFilter && !(n.domains || []).includes(bookDomainFilter)) return false;
      if (entityKindFilter && (n.kind || "concept") !== entityKindFilter) return false;
      return true;
    })
    .sort((a, b) =>
      domainSort === "count" ? (counts[b] || 0) - (counts[a] || 0) || getNodeDisp(a).localeCompare(getNodeDisp(b), "ko") : getNodeDisp(a).localeCompare(getNodeDisp(b), "ko")
    );
  const sumEl = document.getElementById("domainFilterSummary");
  if (sumEl) {
    const parts = [];
    if (nodeConnFilter === "connected") parts.push("연결됨");
    else if (nodeConnFilter === "detached") parts.push("미연결 0개");
    else parts.push("전체");
    if (bookDomainFilter) parts.push(`분야: ${bookDomainFilter}`);
    if (entityKindFilter) parts.push(`성격: ${getEntityKindLabel(entityKindFilter)}`);
    sumEl.textContent = `${ids.length}개 역 표시 · 미연결 ${detachedTotal}개 (${parts.join(" · ")})`;
  }
  document.getElementById("domainListContainer").innerHTML = ids.map(id => {
    const n = nodeRegistry[id];
    const cnt = counts[id] || 0;
    const domChips = (n.domains || []).map(d => `<span class="pill">${d}</span>`).join(" ");
    const kindChip = `<span class="pill verified">${getEntityKindLabel(n.kind || "concept")}</span>`;
    const detachedBadge = cnt === 0 ? `<span class="pill unverified">미연결</span>` : "";
    const delBtn = (cnt === 0 && canDeleteDetached)
      ? `<button class="btn btn-danger" onclick="deleteDetachedNode('${id}')">정리(삭제)</button>`
      : "";
    return `
    <div class="list-row">
      <div>
        <strong>${getNodeDisp(id)}</strong>
        <span class="muted">(${n.disambiguation || ""})</span>
        <div class="row-actions" style="margin-top:4px;">${kindChip} ${domChips} ${detachedBadge}</div>
      </div>
      <div class="row-actions">
        <span class="muted">CK ${cnt}개</span>
        <button class="btn" onclick="domainFilter='${id}'; switchView('list'); renderList();">CK 리스트</button>
        ${delBtn}
      </div>
    </div>
  `;
  }).join("") || `<div class="muted">선택한 조건에 맞는 역이 없습니다.</div>`;
}

function renderVault() {
  const items = ckData.filter(c => vaultIds.has(c.id));
  document.getElementById("vaultListContainer").innerHTML = items.length
    ? items.map(ck => {
        const idx = ckData.findIndex(x => x.id === ck.id);
        return `<div class="list-row">
          <div class="list-main" onclick="currentIdx=${idx}; switchView('story'); renderStory();">
            <strong>${getNodeDisp(ck.a)} — ★ ${getNodeDisp(ck.m)} — ${getNodeDisp(ck.b)}</strong>
            <span class="list-hook">${ck.hook || ""}</span>
          </div>
          <button class="btn" onclick="toggleVault('${ck.id}')">제거</button>
        </div>`;
      }).join("")
    : `<div class="muted">창고에 담긴 CK가 없습니다.</div>`;
}

function renderHof() {
  const rows = computePointsByAuthor();
  document.getElementById("hofBody").innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><button class="btn" style="padding:2px 8px;font-size:0.82rem;" onclick="filterByAuthor('${r.nickname.replace(/'/g, "\\'")}')">${r.nickname}</button></td>
      <td><span class="pill level">${getLevelLabel(r.level)}</span></td>
      <td><span class="pill ${r.verified ? "verified" : "unverified"}">${r.verified ? "인증" : "미인증"}</span></td>
      <td>${r.count}</td>
      <td><strong>${r.points} pt</strong></td>
    </tr>
  `).join("");
}

function maskEmail(email) {
  if (!email || !email.includes("@")) return "-";
  const [local, domain] = email.split("@");
  return (local.slice(0, 1) || "*") + "***@" + domain;
}
function formatDateKst(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "2-digit", day: "2-digit" });
}
function renderAdminUsers() {
  const tbody = document.getElementById("adminUsersBody");
  const countEl = document.getElementById("adminUserCount");
  if (!tbody) return;
  const u = getCurrentUser();
  if (!isAdminUser(u)) {
    if (countEl) countEl.textContent = "권한 없음";
    tbody.innerHTML = `<tr><td colspan="8" class="muted">관리자(Lv.4 이상)만 조회할 수 있습니다.</td></tr>`;
    return;
  }
  const statsMap = new Map();
  for (const p of Object.values(profiles)) {
    statsMap.set(p.user_id, {
      user_id: p.user_id,
      nickname: p.nickname,
      level: Number(p.level) || 1,
      verified: Boolean(p.verified),
      emailFull: p.email || "-",
      created_at: p.created_at || "",
      count: 0,
      points: 0
    });
  }
  for (const ck of ckData) {
    const key = ck.author_id || ck.author || "anon";
    if (!statsMap.has(key)) {
      statsMap.set(key, {
        user_id: key,
        nickname: ck.author || "익명",
        level: Number(ck.author_level) || 1,
        verified: false,
        emailFull: "-",
        created_at: "",
        count: 0,
        points: 0
      });
    }
    const entry = statsMap.get(key);
    entry.count += 1;
    if (isCkVerified(ck)) entry.points += 30;
  }
  const rows = Array.from(statsMap.values()).sort((a, b) => b.points - a.points || b.count - a.count || a.nickname.localeCompare(b.nickname, "ko"));
  if (countEl) countEl.textContent = `${rows.length}명`;
  tbody.innerHTML = rows.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><button class="btn" style="padding:2px 8px;font-size:0.82rem;" onclick="filterByAuthor('${r.nickname.replace(/'/g, "\\'")}')">${r.nickname}</button></td>
      <td><span class="pill level">${getLevelLabel(r.level)}</span></td>
      <td><span class="pill ${r.verified ? "verified" : "unverified"}">${r.verified ? "인증" : "미인증"}</span></td>
      <td>${r.emailFull}</td>
      <td>${r.count}</td>
      <td><strong>${r.points} pt</strong></td>
      <td class="muted">${formatDateKst(r.created_at)}</td>
    </tr>
  `).join("");
}

function renderAll() {
  renderQuiz();
  renderStory();
  renderList();
  renderDomains();
  renderVault();
  renderHof();
  renderAdminUsers();
  window.YEONJI_BUS?.emit("ck:rendered", { count: ckData.length, currentIdx });
}

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

document.getElementById("navTabs").addEventListener("click", e => {
  const btn = e.target.closest(".tab-btn");
  if (btn) switchView(btn.dataset.view);
});
document.getElementById("langSelect").addEventListener("change", e => {
  currentLang = e.target.value;
  saveState();
  renderAll();
});

(async function initApp() {
if (typeof window.loadProfiles === "function") window.loadProfiles();
if (!hasSupabaseConfig()) {
  await loadExternalData();
}
if (typeof window.loadState === "function") 
  window.loadState();
})();