/* 연지 v0.9.6.9 · ADDON: 역 확장(스테이션뷰) 현관 & 기본 역사 패널 */
window.YEONJI_FLAGS = window.YEONJI_FLAGS || {};
if (typeof window.YEONJI_FLAGS.addon_station_ui === "undefined") {
  window.YEONJI_FLAGS.addon_station_ui = true; // 기본 ON (문제 시 false로 즉시 롤백)
}

window.YEONJI_ADDONS = window.YEONJI_ADDONS || {};
window.YEONJI_ADDONS.station = (function () {
  function enabled() {
    return Boolean(window.YEONJI_FLAGS?.addon_station_ui);
  }

  // 특정 노드 ID에 연결된 스토리(노선) 수 계산
  function getConnectedStories(nodeId) {
    const list = Array.isArray(window.ckData) ? window.ckData : [];
    const seen = new Set();
    const out = [];
    for (const ck of list) {
      if (!ck || !ck.id || seen.has(ck.id)) continue;
      if (ck.a === nodeId || ck.m === nodeId || ck.b === nodeId) {
        seen.add(ck.id);
        out.push(ck);
      }
    }
    return out;
  }

  // 노선 수 기반 간단한 혼잡도 라벨
  function getBusyBadge(count) {
    if (count >= 4) return { label: "HOT", cls: "station-busy-hot" };
    if (count >= 2) return { label: "보통", cls: "station-busy-mid" };
    return { label: "한산", cls: "station-busy-low" };
  }

  // 스타일 1회 주입
  function ensureStyles() {
    if (document.getElementById("yeonji-station-style")) return;
    const style = document.createElement("style");
    style.id = "yeonji-station-style";
    style.textContent = `
      .station-gate-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-left: 6px;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(30, 41, 59, 0.65);
        color: #e2e8f0;
        font-size: 0.72rem;
        line-height: 1.4;
        cursor: pointer;
        vertical-align: middle;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .station-gate-chip:hover {
        border-color: rgba(96, 165, 250, 0.8);
        background: rgba(37, 99, 235, 0.25);
      }
      .station-gate-chip.is-hub {
        border-color: rgba(251, 191, 36, 0.55);
      }
      .station-gate-count {
        opacity: 0.8;
        font-variant-numeric: tabular-nums;
      }
      #stationOverlay {
        position: fixed;
        inset: 0;
        z-index: 1200;
        background: rgba(2, 6, 23, 0.72);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      #stationOverlay .station-modal {
        width: min(640px, 100%);
        max-height: 82vh;
        overflow-y: auto;
        background: var(--surface, #0f172a);
        border: 1px solid var(--border, rgba(148, 163, 184, 0.25));
        border-radius: 16px;
        padding: 18px;
        color: var(--text, #f8fafc);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      }
      .station-busy-hot { color: #fbbf24; font-weight: 600; }
      .station-busy-mid { color: #93c5fd; }
      .station-busy-low { color: #94a3b8; }
      .station-route-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border: 1px solid rgba(148, 163, 184, 0.18);
        border-radius: 10px;
        margin-top: 8px;
        background: rgba(15, 23, 42, 0.5);
        cursor: pointer;
      }
      .station-route-row:hover {
        border-color: rgba(96, 165, 250, 0.55);
      }
    `;
    document.head.appendChild(style);
  }

  // 역사(스테이션) 진입 모달 열기
  function open(nodeId) {
    if (!enabled() || !nodeId) return;
    ensureStyles();

    const old = document.getElementById("stationOverlay");
    if (old) old.remove();

    const disp = typeof window.getNodeDisp === "function" ? window.getNodeDisp(nodeId) : nodeId;
    const routes = getConnectedStories(nodeId);
    const busy = getBusyBadge(routes.length);

    const overlay = document.createElement("div");
    overlay.id = "stationOverlay";
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) overlay.remove();
    });

    const rowsHtml = routes.length
      ? routes
          .map((ck) => {
            const idx = window.ckData.findIndex((x) => x.id === ck.id);
            const a = typeof window.getNodeDisp === "function" ? window.getNodeDisp(ck.a) : ck.a;
            const m = typeof window.getNodeDisp === "function" ? window.getNodeDisp(ck.m) : ck.m;
            const b = typeof window.getNodeDisp === "function" ? window.getNodeDisp(ck.b) : ck.b;
            return `
              <div class="station-route-row" data-ck-idx="${idx}">
                <div>
                  <div style="font-weight:600; font-size:0.92rem;">${a} — ★ ${m} — ${b}</div>
                  <div style="font-size:0.8rem; opacity:0.78; margin-top:2px;">${ck.hook || ""}</div>
                </div>
                <span class="btn" style="padding:4px 10px; font-size:0.78rem;">이동</span>
              </div>
            `;
          })
          .join("")
      : `<div class="muted" style="margin-top:10px;">연결된 노선(스토리)이 아직 없습니다.</div>`;

    overlay.innerHTML = `
      <div class="station-modal" role="dialog" aria-modal="true" aria-label="${disp} 역사">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px;">
          <div>
            <div style="font-size:0.78rem; opacity:0.72;">연지 역사 · Station Gate</div>
            <h3 style="margin:4px 0 0; font-size:1.25rem;">${disp}</h3>
            <div style="font-size:0.82rem; margin-top:4px;">
              연결 노선 <strong>${routes.length}개</strong> ·
              혼잡도 <span class="${busy.cls}">${busy.label}</span>
            </div>
          </div>
          <button class="btn" type="button" id="stationCloseBtn">닫기</button>
        </div>
        <div style="margin-top:14px; border-top:1px solid rgba(148,163,184,0.2); padding-top:12px;">
          <div style="font-size:0.86rem; font-weight:600; margin-bottom:4px;">승강장 연결 노선</div>
          ${rowsHtml}
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    overlay.querySelector("#stationCloseBtn")?.addEventListener("click", () => overlay.remove());
    overlay.querySelectorAll(".station-route-row").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = Number(row.getAttribute("data-ck-idx"));
        overlay.remove();
        if (!Number.isNaN(idx) && idx >= 0) {
          window.currentIdx = idx;
          if (typeof window.switchView === "function") window.switchView("story");
          if (typeof window.renderStory === "function") window.renderStory();
        }
      });
    });
  }

  // 스토리뷰 노드 캡슐에 '역사 ↗' 게이트 칩 자동 부착
  function decorateStoryCapsules() {
    const panel = document.getElementById("storyPanel");
    if (!panel) return;
    const pills = panel.querySelectorAll(".story-node-pill");
    if (!pills.length) return;

    pills.forEach((pill, i) => {
    const next = pill.nextElementSibling;
    if (pill.querySelector(".station-gate-chip") || next?.classList?.contains("station-gate-chip")) {
      return;
    }

    const nodeId =
      nodeIds[i] ||
      pill.dataset.nodeId ||
      pill.getAttribute("data-node-id") ||
      null;
    if (!nodeId) return;

    const count = typeof getConnectedStories === "function"
      ? getConnectedStories(nodeId).length
      : 0;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "station-gate-chip" + (count >= 2 ? " is-hub" : "");
    btn.title = `역사 입장 (연결 노선 ${count}개)`;
    btn.innerHTML = `역사 ↗ <span class="station-gate-count">${count}선</span>`;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      open(nodeId);
    });

    // 인라인 캡슐 안쪽 클리핑을 피하려면 캡슐 옆에 붙이는 쪽이 안전합니다.
    pill.insertAdjacentElement("afterend", btn);
  });
  }

  // 스토리뷰 렌더 후 자동 부착(ck:rendered 이벤트 + renderStory 래핑)
  function init() {
    if (window.YEONJI_BUS?.on) {
      window.YEONJI_BUS.on("ck:rendered", decorateStoryCapsules);
    }
    if (typeof window.renderStory === "function" && !window.renderStory.__stationWrapped) {
      const orig = window.renderStory;
      const wrapped = function (...args) {
        const res = orig.apply(this, args);
        try {
          decorateStoryCapsules();
        } catch (err) {
          console.warn("[station] decorate failed:", err);
        }
        return res;
      };
      wrapped.__stationWrapped = true;
      window.renderStory = wrapped;
    }
    decorateStoryCapsules();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return { enabled, open, decorateStoryCapsules };
})();