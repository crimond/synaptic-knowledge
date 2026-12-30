/* 연지 v0.9.6.8 · CORE: 데이터 계약, 중의어 구분, 상태/권한, CRUD, 뷰/탭 동기화 */
const LEVEL_LABELS = {
  1: "Lv.1 입문",
  2: "Lv.2 연결자",
  3: "Lv.3 환승역장",
  4: "Lv.4 설계자"
};

const CAPSULE_COLORS = [
  { stroke: "rgba(96, 165, 250, 0.72)", fill: "rgba(96, 165, 250, 0.14)", label: "#93c5fd" },
  { stroke: "rgba(52, 211, 153, 0.72)", fill: "rgba(52, 211, 153, 0.14)", label: "#6ee7b7" },
  { stroke: "rgba(251, 191, 36, 0.72)", fill: "rgba(251, 191, 36, 0.13)", label: "#fde68a" },
  { stroke: "rgba(192, 132, 252, 0.72)", fill: "rgba(192, 132, 252, 0.14)", label: "#e9d5ff" },
  { stroke: "rgba(248, 113, 113, 0.72)", fill: "rgba(248, 113, 113, 0.13)", label: "#fecaca" }
];

const BOOK_DOMAINS = [
  "예술", "스포츠", "문학", "인문", "종교", "역사",
  "경제/경영", "자기계발", "취미", "과학", "IT", "기타"
];

const ENTITY_KINDS = [
  { id: "person", label: "인물" },
  { id: "year", label: "연도·숫자" },
  { id: "emotion", label: "감정" },
  { id: "place", label: "장소" },
  { id: "tech", label: "기술·사물" },
  { id: "concept", label: "개념" },
  { id: "brand", label: "브랜드" },
  { id: "other", label: "기타" }
];

const VIEW_TO_TAB_GROUP = {
  quiz: "quiz",
  story: "story",
  list: "story",
  map: "map",
  global: "map",
  domains: "domains",
  vault: "vault",
  hof: "vault",
  guide: "guide",
  admin: "admin"
};

function getEntityKindLabel(kind) {
  return ENTITY_KINDS.find(k => k.id === kind)?.label || "개념";
}

function readLegacyStateRaw() {
  for (const key of LEGACY_STATE_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw) return raw;
  }
  return null;
}

function clearAllStateKeys() {
  localStorage.removeItem(STORAGE_KEY);
  for (const key of LEGACY_STATE_KEYS) localStorage.removeItem(key);
}

function getActiveViewName() {
  const active = document.querySelector(".view-section.active");
  return active ? active.id.replace(/^view-/, "") : "quiz";
}

function syncNavActiveState(view) {
  const group = VIEW_TO_TAB_GROUP[view] || view;
  document.querySelectorAll("#navTabs .tab-btn, #navTabs .icon-tab-btn").forEach(btn => {
    const target = btn.getAttribute("data-view");
    btn.classList.toggle("active", target === group || target === view);
  });
  document.querySelectorAll(".sub-seg-btn").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-subview") === view);
  });
}

function renderActiveView() {
  const view = getActiveViewName();
  syncNavActiveState(view);
  const vc = document.getElementById("vaultCount");
  if (vc) vc.textContent = vaultIds.size;
  if (view === "quiz") renderQuiz();
  else if (view === "story") renderStory();
  else if (view === "list") renderList();
  else if (view === "domains") renderDomains();
  else if (view === "vault") renderVault();
  else if (view === "hof") renderHof();
  else if (view === "admin") renderAdminUsers();
  else if (view === "map") drawSingleMap();
  else if (view === "global") drawGlobalMap();
  window.YEONJI_BUS?.emit("view:rendered", { view, count: ckData.length, currentIdx });
}