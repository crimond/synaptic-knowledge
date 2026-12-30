/* js/addons/station.js — v0.9.6.9 역사(스테이션) 현관 애드온 */
(function () {
  "use strict";

  const STYLE_ID = "yeonji-station-gate-style";
  const CHIP_CLASS = "station-gate-chip";
  const OVERLAY_ID = "yeonji-station-modal-overlay";

  let observer = null;
  let rafId = 0;

  function isEnabled() {
    const flags = window.YEONJI_FLAGS;
    if (!flags || typeof flags.addon_station_ui === "undefined") return true;
    return Boolean(flags.addon_station_ui);
  }

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${CHIP_CLASS} {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin: 0 6px 0 4px;
        padding: 2px 8px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(30, 41, 59, 0.85);
        color: #e2e8f0;
        font-size: 11px;
        line-height: 1.4;
        cursor: pointer;
        vertical-align: middle;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .${CHIP_CLASS}:hover {
        border-color: #60a5fa;
        background: rgba(59, 130, 246, 0.22);
      }
      .${CHIP_CLASS}.is-hub {
        border-color: rgba(250, 204, 21, 0.75);
        color: #fef08a;
      }
      .station-gate-count {
        opacity: 0.85;
        font-weight: 600;
      }
      #${OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: center;
        background: rgba(2, 6, 23, 0.72);
        backdrop-filter: blur(4px);
      }
      #${OVERLAY_ID}.is-open {
        display: flex;
      }
      .station-modal-card {
        width: min(520px, calc(100vw - 32px));
        max-height: 80vh;
        overflow: auto;
        border-radius: 14px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: #0f172a;
        color: #f8fafc;
        padding: 18px 20px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
      }
      .station-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
      }
      .station-modal-close {
        border: 1px solid rgba(148, 163, 184, 0.3);
        background: transparent;
        color: #e2e8f0;
        border-radius: 8px;
        padding: 4px 10px;
        cursor: pointer;
      }
      .station-route-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        text-align: left;
        padding: 10px 12px;
        margin-top: 8px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        background: rgba(30, 41, 59, 0.65);
        color: #f1f5f9;
        cursor: pointer;
      }
      .station-route-row:hover {
        border-color: #60a5fa;
      }
      .station-congestion {
        font-size: 11px;
        padding: 2px 8px;
        border-radius: 999px;
        font-weight: 600;
      }
      .station-congestion.is-hot { background: rgba(239, 68, 68, 0.25); color: #fca5a5; }
      .station-congestion.is-mid { background: rgba(234, 179, 8, 0.22); color: #fde047; }
      .station-congestion.is-low { background: rgba(34, 197, 94, 0.2); color: #86efac; }
    `;
    document.head.appendChild(style);
  }

  function getStories() {
    if (Array.isArray(window.ckData)) return window.ckData;
    try {
      if (typeof ckData !== "undefined" && Array.isArray(ckData)) return ckData;
    } catch (_) {}
    return [];
  }

  function getCurrentStory() {
    const stories = getStories();
    if (!stories.length) return null;
    let idx = 0;
    try {
      if (typeof currentIdx === "number" && currentIdx >= 0) idx = currentIdx;
    } catch (_) {}
    return stories[idx % stories.length] || null;
  }

  function getNodeLabel(nodeId, fallbackText) {
    const reg = window.nodeRegistry;
    const entry = reg && reg[nodeId];
    if (entry && typeof entry === "object") {
      return entry.label || entry.name || entry.title || fallbackText || nodeId;
    }
    if (typeof entry === "string") return entry;
    return fallbackText || nodeId;
  }

  function normalizeLabel(text) {
    return String(text || "")
      .replace(/\[W\]/gi, "")
      .replace(/^★\s*/, "")
      .trim();
  }

  function getConnectedStories(nodeId) {
    if (!nodeId) return [];
    return getStories().filter(
      (s) => s && (s.a === nodeId || s.m === nodeId || s.b === nodeId)
    );
  }

  function getCongestion(count) {
    if (count >= 4) return { label: "HOT", cls: "is-hot" };
    if (count >= 2) return { label: "보통", cls: "is-mid" };
    return { label: "한산", cls: "is-low" };
  }

  function ensureModal() {
    let overlay = document.getElementById(OVERLAY_ID);
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = `
      <div class="station-modal-card" role="dialog" aria-modal="true">
        <div class="station-modal-head">
          <div>
            <strong id="stationModalTitle">역사 대기실</strong>
            <div id="stationModalSub" style="font-size:12px; opacity:0.75;"></div>
          </div>
          <button type="button" class="station-modal-close" id="stationModalClose">닫기</button>
        </div>
        <div id="stationModalBody"></div>
      </div>
    `;
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeModal();
    });
    overlay.querySelector("#stationModalClose")?.addEventListener("click", closeModal);
    document.body.appendChild(overlay);
    return overlay;
  }

  function closeModal() {
    const overlay = document.getElementById(OVERLAY_ID);
    if (overlay) overlay.classList.remove("is-open");
  }

  function openStationModal(nodeId, fallbackLabel) {
    if (!isEnabled()) return;
    ensureStyles();
    const overlay = ensureModal();
    const routes = getConnectedStories(nodeId);
    const title = getNodeLabel(nodeId, fallbackLabel);
    const cong = getCongestion(routes.length);

    const titleEl = overlay.querySelector("#stationModalTitle");
    const subEl = overlay.querySelector("#stationModalSub");
    const bodyEl = overlay.querySelector("#stationModalBody");

    if (titleEl) titleEl.textContent = `${title} 역사`;
    if (subEl) subEl.textContent = `연결 노선 ${routes.length}개 · 혼잡도 ${cong.label}`;

    if (!bodyEl) return;
    if (!routes.length) {
      bodyEl.innerHTML = `<div style="opacity:0.75; padding:12px 0;">이 역과 연결된 노선이 아직 없습니다.</div>`;
    } else {
      bodyEl.innerHTML = "";
      routes.forEach((story, i) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "station-route-row";
        const routeName = `${getNodeLabel(story.a, story.a)} — ★ ${getNodeLabel(story.m, story.m)} — ${getNodeLabel(story.b, story.b)}`;
        row.innerHTML = `
          <span><strong>노선 ${i + 1}.</strong> ${routeName}</span>
          <span class="station-congestion ${cong.cls}">${cong.label}</span>
        `;
        row.addEventListener("click", () => {
          closeModal();
          const stories = getStories();
          const targetIdx = stories.findIndex((item) => item.id === story.id);
          if (targetIdx >= 0 && typeof window.openStoryByIndex === "function") {
            window.openStoryByIndex(targetIdx);
          } else if (targetIdx >= 0 && typeof window.selectStory === "function") {
            window.selectStory(targetIdx);
          } else if (typeof window.switchView === "function") {
            if (typeof currentIdx !== "undefined") {
              try { currentIdx = targetIdx; } catch (_) {}
            }
            window.switchView("story");
          }
        });
        bodyEl.appendChild(row);
      });
    }

    overlay.classList.add("is-open");
  }

  function resolveNodeIds(pills) {
    const story = getCurrentStory();
    const storyIds = story ? [story.a, story.m, story.b].filter(Boolean) : [];
    const customIds = Array.isArray(window.__stationNodeIds) ? window.__stationNodeIds : [];

    return pills.map((pill, i) => {
      const attrId = pill.dataset.nodeId || pill.getAttribute("data-node-id");
      if (attrId) return attrId;
      if (customIds[i]) return customIds[i];
      if (storyIds[i]) return storyIds[i];

      const label = normalizeLabel(pill.textContent);
      const reg = window.nodeRegistry;
      if (reg && typeof reg === "object" && label) {
        const hit = Object.entries(reg).find(([, v]) => {
          const vLabel = typeof v === "string" ? v : v?.label || v?.name || "";
          return normalizeLabel(vLabel) === label;
        });
        if (hit) return hit[0];
      }
      return label || null;
    });
  }

  function decorateStoryCapsules() {
    if (!isEnabled()) return;
    ensureStyles();

    const panel = document.getElementById("storyPanel");
    if (!panel) return;

    const pills = Array.from(panel.querySelectorAll(".story-node-pill"));
    if (!pills.length) return;

    const nodeIds = resolveNodeIds(pills);

    pills.forEach((pill, i) => {
      const next = pill.nextElementSibling;
      if (
        pill.querySelector(`.${CHIP_CLASS}`) ||
        (next && next.classList && next.classList.contains(CHIP_CLASS))
      ) {
        return;
      }

      const nodeId = nodeIds[i];
      if (!nodeId) return;

      const label = normalizeLabel(pill.textContent);
      const count = getConnectedStories(nodeId).length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = CHIP_CLASS + (count >= 2 ? " is-hub" : "");
      btn.dataset.stationGate = "1";
      btn.dataset.nodeId = nodeId;
      btn.title = `역사 입장 (연결 노선 ${count}개)`;
      btn.innerHTML = `역사 ↗ <span class="station-gate-count">${count}선</span>`;
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStationModal(nodeId, label);
      });

      pill.insertAdjacentElement("afterend", btn);
    });
  }

  function scheduleDecorate() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      try {
        decorateStoryCapsules();
      } catch (err) {
        console.warn("[station] decorate failed:", err);
      }
    });
  }

  function bindHooks() {
    const bus = window.YEONJI_BUS;
    if (bus && typeof bus.on === "function") {
      bus.on("ck:rendered", scheduleDecorate);
      bus.on("story:rendered", scheduleDecorate);
    }

    const panel = document.getElementById("storyPanel");
    if (panel && !observer) {
      observer = new MutationObserver((mutations) => {
        const onlyChipMutated = mutations.every((m) =>
          Array.from(m.addedNodes).every(
            (n) => n.nodeType === 1 && n.classList && n.classList.contains(CHIP_CLASS)
          )
        );
        if (!onlyChipMutated) scheduleDecorate();
      });
      observer.observe(panel, { childList: true, subtree: true });
    }
  }

  function init() {
    ensureStyles();
    bindHooks();
    scheduleDecorate();
  }

  window.YEONJI_ADDONS = window.YEONJI_ADDONS || {};
  window.YEONJI_ADDONS.station = {
    enabled: isEnabled,
    init,
    decorateStoryCapsules,
    open: openStationModal,
    close: closeModal,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();