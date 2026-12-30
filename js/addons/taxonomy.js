/* 연지 v0.9.6.8 · ADDON: 분류/추천 휴리스틱, 시드 데이터 & 상태/CRUD */
let pendingTaxonomy = { a: null, m: null, b: null };

function classifyNodeHeuristic(label, contextText = "") {
  const text = `${label || ""} ${contextText || ""}`.toLowerCase();
  const raw = (label || "").trim();

  let kind = "concept";
  let kindSource = "rule";
  if (/^\d{2,4}(년)?$|6\.25|전쟁|세기|원년/.test(raw)) kind = "year";
  else if (/행복|슬픔|우울|희망|분노|불안|기쁨|감정|향수/.test(text)) kind = "emotion";
  else if (/베토벤|링컨|세종|다빈치|아인슈타인|동포|인물|작가|화가|음악가/.test(text)) kind = "person";
  else if (/인천|하와이|교토|둔황|빈|에티오피아|서울|도시|섬|해협|대륙|제국|학교|대학/.test(text)) kind = "place";
  else if (/렌즈|프로젝터|벨크로|우주복|나침반|자철석|gps|활자|유니코드|종이|차|커피|백신|자동차|골프/.test(text)) kind = "tech";

  const domains = [];
  const addDom = (d) => { if (!domains.includes(d) && domains.length < 2) domains.push(d); };
  if (/베토벤|음악|미술|오리가미|다도|예술|조형|영화|렌즈|프로젝터/.test(text)) addDom("예술");
  if (/스포츠|골프|경기|운동|올림픽/.test(text)) addDom("스포츠");
  if (/문학|소설|시|고전|서사|문자|한글/.test(text)) addDom("문학");
  if (/철학|카페|인문|감정|행복|우울|희망|사유|윤리/.test(text)) addDom("인문");
  if (/역사|전쟁|6\.25|실크로드|둔황|이주|제국|성금|백신|우두/.test(text)) addDom("역사");
  if (/경제|경영|무역|시장|성금|브랜드|기업|금융/.test(text)) addDom("경제/경영");
  if (/습관|자기계발|목표|루틴|성장/.test(text)) addDom("자기계발");
  if (/취미|커피|차|여행|수집|종이접기/.test(text)) addDom("취미");
  if (/과학|물리|의학|면역|생체|자철석|난류|렌즈|우주/.test(text)) addDom("과학");
  if (/it|유니코드|gps|위성|디지털|컴퓨터|ai|소프트웨어/.test(text)) addDom("IT");

  if (!domains.length) {
    if (kind === "year") addDom("역사");
    else if (kind === "emotion") addDom("인문");
    else if (kind === "person") addDom("인문");
    else if (kind === "place") addDom("역사");
    else if (kind === "tech") addDom("과학");
    else addDom("인문");
  }
  return { domains, kind, confidence: 0.78, source: kindSource };
}

function ensureNodeTaxonomy(node) {
  if (!node) return;
  const disp = node.labels?.ko?.disp || node.disambiguation || "";
  if (!Array.isArray(node.domains) || !node.domains.length || !node.kind) {
    const guess = classifyNodeHeuristic(disp, node.disambiguation || "");
    node.domains = Array.isArray(node.domains) && node.domains.length ? node.domains : guess.domains;
    node.kind = node.kind || guess.kind;
    node.group_source = node.group_source || "rule";
  }
}

let nodeRegistry = {
  node_inha: { origin_lang: "ko", disambiguation: "인천 소재 대학교", aliases: ["인하대학교"], labels: { ko: { disp: "인하대" }, en: { disp: "Inha Univ." }, ja: { disp: "仁荷大" } } },
  node_incheon: { origin_lang: "ko", disambiguation: "대한민국 항구도시", aliases: [], labels: { ko: { disp: "인천" }, en: { disp: "Incheon" }, ja: { disp: "仁川" } } },
  node_hawaii: { origin_lang: "ko", disambiguation: "미국 태평양 제도 주", aliases: [], labels: { ko: { disp: "하와이" }, en: { disp: "Hawaii" }, ja: { disp: "ハワイ" } } },
  node_tea: { origin_lang: "ko", disambiguation: "마시는 잎차·음료", aliases: ["녹차", "홍차"], labels: { ko: { disp: "차" }, en: { disp: "Tea" }, ja: { disp: "茶" } } },
  node_kyoto: { origin_lang: "ko", disambiguation: "일본 전통 문화 도시", aliases: [], labels: { ko: { disp: "교토" }, en: { disp: "Kyoto" }, ja: { disp: "京都" } } },
  node_golf: { origin_lang: "ko", disambiguation: "구기 스포츠", aliases: [], labels: { ko: { disp: "골프" }, en: { disp: "Golf" }, ja: { disp: "ゴルフ" } } },
  node_vw_golf: { origin_lang: "ko", disambiguation: "폭스바겐 해치백 자동차", aliases: ["골프 자동차"], labels: { ko: { disp: "폭스바겐 골프" }, en: { disp: "VW Golf" }, ja: { disp: "VWゴルフ" } } },
  node_gulf_stream: { origin_lang: "ko", disambiguation: "대서양 난류", aliases: [], labels: { ko: { disp: "걸프스트림" }, en: { disp: "Gulf Stream" }, ja: { disp: "メキシコ湾流" } } },
  node_silk_road: { origin_lang: "ko", disambiguation: "동서 교역로", aliases: [], labels: { ko: { disp: "실크로드" }, en: { disp: "Silk Road" }, ja: { disp: "シルクロード" } } },
  node_dunhuang: { origin_lang: "ko", disambiguation: "사막 오아시스 관문", aliases: [], labels: { ko: { disp: "둔황" }, en: { disp: "Dunhuang" }, ja: { disp: "敦煌" } } },
  node_coffee: { origin_lang: "ko", disambiguation: "사용자 등록 노드", aliases: [], labels: { ko: { disp: "커피" }, en: { disp: "Coffee" }, ja: { disp: "コーヒー" } } },
  node_ethiopia: { origin_lang: "ko", disambiguation: "커피 발상지 국가", aliases: [], labels: { ko: { disp: "에티오피아" }, en: { disp: "Ethiopia" }, ja: { disp: "エチオピア" } } },
  node_vienna: { origin_lang: "ko", disambiguation: "카페 문화의 도시", aliases: [], labels: { ko: { disp: "빈" }, en: { disp: "Vienna" }, ja: { disp: "ウィーン" } } },
  node_hangul: { origin_lang: "ko", disambiguation: "훈민정음 문자 체계", aliases: [], labels: { ko: { disp: "한글" }, en: { disp: "Hangul" }, ja: { disp: "ハングル" } } },
  node_typographic: { origin_lang: "ko", disambiguation: "활자 인쇄 기술", aliases: [], labels: { ko: { disp: "금속활자" }, en: { disp: "Metal Type" }, ja: { disp: "金属活字" } } },
  node_unicode: { origin_lang: "ko", disambiguation: "국제 문자 인코딩", aliases: [], labels: { ko: { disp: "유니코드" }, en: { disp: "Unicode" }, ja: { disp: "ユニコード" } } },
  node_lighthouse: { origin_lang: "ko", disambiguation: "항해 유도 등대", aliases: [], labels: { ko: { disp: "등대" }, en: { disp: "Lighthouse" }, ja: { disp: "灯台" } } },
  node_fresnel: { origin_lang: "ko", disambiguation: "계단식 집광 렌즈", aliases: [], labels: { ko: { disp: "프레넬 렌즈" }, en: { disp: "Fresnel Lens" }, ja: { disp: "フレネルレンズ" } } },
  node_projector: { origin_lang: "ko", disambiguation: "영상 투사 장치", aliases: [], labels: { ko: { disp: "프로젝터" }, en: { disp: "Projector" }, ja: { disp: "プロジェクター" } } },
  node_velcro: { origin_lang: "ko", disambiguation: "찍찍이 패스너", aliases: [], labels: { ko: { disp: "벨크로" }, en: { disp: "Velcro" }, ja: { disp: "ベルクロ" } } },
  node_burdock: { origin_lang: "ko", disambiguation: "갈고리 씨앗 식물", aliases: [], labels: { ko: { disp: "우엉 씨앗" }, en: { disp: "Burdock Seed" }, ja: { disp: "ゴボウの種" } } },
  node_spacesuit: { origin_lang: "ko", disambiguation: "우주 비행 복장", aliases: [], labels: { ko: { disp: "우주복" }, en: { disp: "Spacesuit" }, ja: { disp: "宇宙服" } } },
  node_compass: { origin_lang: "ko", disambiguation: "방위 측정 기구", aliases: [], labels: { ko: { disp: "나침반" }, en: { disp: "Compass" }, ja: { disp: "コンパス" } } },
  node_lodestone: { origin_lang: "ko", disambiguation: "천연 자철석", aliases: [], labels: { ko: { disp: "자철석" }, en: { disp: "Lodestone" }, ja: { disp: "磁鉄鉱" } } },
  node_gps: { origin_lang: "ko", disambiguation: "위성 항법 시스템", aliases: [], labels: { ko: { disp: "GPS" }, en: { disp: "GPS" }, ja: { disp: "GPS" } } },
  node_vaccine: { origin_lang: "ko", disambiguation: "면역 예방 접종", aliases: [], labels: { ko: { disp: "백신" }, en: { disp: "Vaccine" }, ja: { disp: "ワクチン" } } },
  node_cowpox: { origin_lang: "ko", disambiguation: "우두 바이러스", aliases: [], labels: { ko: { disp: "우두" }, en: { disp: "Cowpox" }, ja: { disp: "牛痘" } } },
  node_herd_immunity: { origin_lang: "ko", disambiguation: "집단 방어 원리", aliases: [], labels: { ko: { disp: "집단면역" }, en: { disp: "Herd Immunity" }, ja: { disp: "集団免疫" } } },
  node_paper: { origin_lang: "ko", disambiguation: "기록용 종이", aliases: [], labels: { ko: { disp: "종이" }, en: { disp: "Paper" }, ja: { disp: "紙" } } },
  node_wasp_nest: { origin_lang: "ko", disambiguation: "말벌 섬유 집", aliases: [], labels: { ko: { disp: "말벌집" }, en: { disp: "Wasp Nest" }, ja: { disp: "スズメバチの巣" } } },
  node_origami: { origin_lang: "ko", disambiguation: "종이접기 예술", aliases: [], labels: { ko: { disp: "오리가미" }, en: { disp: "Origami" }, ja: { disp: "折り紙" } } }
};

let ckData = [
  { id: "ck_001", a: "node_incheon", m: "node_inha", b: "node_hawaii", hook: "하와이 이주 동포의 성금으로 세워진 대학", hint: "사탕수수 농장", story: "인천을 떠나 하와이로 이주한 동포들이 모은 성금이 인하대학교 설립의 밑거름이 되었습니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 4, dislikes: 0, comments: [] },
  { id: "ck_002", a: "node_incheon", m: "node_tea", b: "node_kyoto", hook: "항구와 다도 문화가 만나는 접점", hint: "잎차", story: "무역과 교류의 역사 속에서 차(茶) 문화는 지역 간 감각을 잇는 환승역 역할을 합니다.", author_id: "usr_demo_2", author: "역무원", author_level: 2, likes: 2, dislikes: 0, comments: [] },
  { id: "ck_003", a: "node_gulf_stream", m: "node_vw_golf", b: "node_golf", hook: "폭스바겐 골프 자동차와 스포츠 골프는 관련 없다", hint: "독일어 Golfstrom", story: "폭스바겐 골프는 멕시코만 난류(걸프스트림)에서 이름을 빌렸을 뿐 스포츠 골프와는 무관합니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 7, dislikes: 0, comments: [] },
  { id: "ck_004", a: "node_silk_road", m: "node_dunhuang", b: "node_tea", hook: "사막 오아시스에서 교차한 차 무역의 기억", hint: "막고굴과 대상", story: "둔황은 동서 교역의 관문으로, 차와 비단·불교 문화가 함께 이동하던 환승역이었습니다.", author_id: "usr_demo_2", author: "역무원", author_level: 2, likes: 5, dislikes: 0, comments: [] },
  { id: "ck_005", a: "node_ethiopia", m: "node_coffee", b: "node_vienna", hook: "고원 원두가 유럽의 사유 공간으로 이어진 노선", hint: "카페 문화", story: "에티오피아에서 출발한 커피는 교역로를 거쳐 빈의 카페 문화 속에서 철학·예술 담론을 품었습니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 6, dislikes: 0, comments: [] },
  { id: "ck_006", a: "node_hangul", m: "node_typographic", b: "node_unicode", hook: "조합 원리를 지닌 문자가 디지털 표준에 닿기까지", hint: "초성·중성·종성", story: "문자 설계의 과학성과 인쇄 기술의 축적은 유니코드 시대의 다국어 표현 체계로 확장되었습니다.", author_id: "usr_demo_3", author: "설계자K", author_level: 4, likes: 8, dislikes: 0, comments: [] },
  { id: "ck_007", a: "node_lighthouse", m: "node_fresnel", b: "node_projector", hook: "바다의 빛을 모으던 렌즈가 거실의 스크린으로", hint: "계단식 집광", story: "등대 광량을 극대화하기 위해 고안된 프레넬 렌즈는 얇고 가벼운 광학계로 초단초점 프로젝터에도 쓰입니다.", author_id: "usr_demo_2", author: "역무원", author_level: 2, likes: 3, dislikes: 0, comments: [] },
  { id: "ck_008", a: "node_burdock", m: "node_velcro", b: "node_spacesuit", hook: "산책길 씨앗의 갈고리가 무중력 장비를 잠그다", hint: "생체모방공학", story: "개옷에 달라붙던 우엉 씨앗의 미세 갈고리 구조에서 착안한 벨크로는 우주복 체결의 핵심이 되었습니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 9, dislikes: 0, comments: [] },
  { id: "ck_009", a: "node_lodestone", m: "node_compass", b: "node_gps", hook: "자석 바늘의 방향 감각이 위성 좌표계로 진화", hint: "항법의 역사", story: "천연 자철석과 나침반이 열었던 대항해의 길은 오늘날 인공위성 기반 GPS 항법으로 이어집니다.", author_id: "usr_demo_3", author: "설계자K", author_level: 4, likes: 5, dislikes: 0, comments: [] },
  { id: "ck_010", a: "node_cowpox", m: "node_vaccine", b: "node_herd_immunity", hook: "작은 면역 실험이 사회 전체의 방패가 되다", hint: "예방의학", story: "우두 접종에서 출발한 백신 개념은 개인의 항체를 넘어 공동체 차원의 집단면역으로 확장되었습니다.", author_id: "usr_demo_2", author: "역무원", author_level: 2, likes: 4, dislikes: 0, comments: [] },
  { id: "ck_011", a: "node_wasp_nest", m: "node_paper", b: "node_origami", hook: "말벌집의 섬유 구조가 종이와 조형 예술로 이어지다", hint: "목질 섬유", story: "말벌이 나무 섬유를 씹어 만든 둥지에서 영감을 얻은 종이 문화는 접는 기하학인 오리가미로 꽃피었습니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 6, dislikes: 0, comments: [] },
  { id: "ck_012", a: "node_compass", m: "node_silk_road", b: "node_dunhuang", hook: "방향을 찾는 감각이 사막 교역로의 환승역을 잇다", hint: "항법과 대상", story: "나침반과 항법 지식이 더해지며 동서 교역로는 둔황 같은 거점 도시를 중심으로 더 촘촘해졌습니다.", author_id: "usr_demo_1", author: "제니(선로지기)", author_level: 3, likes: 5, dislikes: 0, comments: [] }
];

let profiles = {};
let currentUserId = null;
let currentLang = "ko";
let currentIdx = 0;
let rewardPolicy = "unconditional";
let listSort = "popular";
let domainSort = "count";
let domainFilter = null;
let authorFilter = null;
let vaultIds = new Set();
let editingCkId = null;

let showCapsules = true;
let nodePositions = {};
let dragState = { active: false, nodeId: null, moved: false, startX: 0, startY: 0 };

let selectedNodeIds = { a: null, m: null, b: null };
let forceNewNodeRole = { a: false, m: false, b: false };
let newNodeDisambig = { a: "", m: "", b: "" };
let newNodeDomain = { a: "", m: "", b: "" };
let newNodeKind = { a: "", m: "", b: "" };

let bookDomainFilter = "";
let entityKindFilter = "";
let nodeConnFilter = "connected";

function renderBrandLogos() {
  const ids = ["headerLogoCanvas", "splashLogoCanvas", "guideLogoCanvas"];
  for (const id of ids) {
    const c = document.getElementById(id);
    if (!c) continue;
    const ctx = c.getContext("2d");
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081124";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#93c5fd";
    ctx.lineWidth = Math.max(3, w * 0.07);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.5); ctx.lineTo(w * 0.82, h * 0.5); ctx.stroke();
    ctx.fillStyle = "#60a5fa";
    ctx.beginPath(); ctx.arc(w * 0.22, h * 0.5, w * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w * 0.78, h * 0.5, w * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#34d399";
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, w * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#081124";
    ctx.font = `800 ${Math.round(w * 0.18)}px sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("★", w * 0.5, h * 0.52);
  }
}

function dismissSplash() {
  renderBrandLogos();
  document.getElementById("splashScreen")?.classList.add("hide");
}

function normalizeEmail(email) { return (email || "").trim().toLowerCase(); }
function isValidEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function generateUserId(email) {
  let hash = 0;
  for (let i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
  return "usr_" + hash.toString(16);
}
function getLevelLabel(lv) { return LEVEL_LABELS[Number(lv) || 1] || `Lv.${lv}`; }
function getCurrentUser() { return currentUserId && profiles[currentUserId] ? profiles[currentUserId] : null; }
function isAdminUser(u = getCurrentUser()) { return Boolean(u && Number(u.level) >= 4); }
function canEditCk(ck, u = getCurrentUser()) {
  if (!u || !ck) return false;
  return isAdminUser(u) || Boolean(ck.author_id && ck.author_id === u.user_id);
}

function loadProfiles() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      profiles = parsed.profiles || {};
      currentUserId = parsed.currentUserId && profiles[parsed.currentUserId] ? parsed.currentUserId : null;
    }
  } catch (e) { console.warn("프로필 로드 실패:", e); }

  const seedUsers = [
    { user_id: "usr_demo_1", email: "jenny@yeonji.app", nickname: "제니(선로지기)", level: 3, verified: true, created_at: "2026-12-20T09:00:00.000Z" },
    { user_id: "usr_demo_2", email: "station@yeonji.app", nickname: "역무원", level: 2, verified: true, created_at: "2026-12-21T10:30:00.000Z" },
    { user_id: "usr_demo_3", email: "architect@yeonji.app", nickname: "설계자K", level: 4, verified: true, created_at: "2026-12-19T08:00:00.000Z" }
  ];
  let addedSeed = false;
  for (const su of seedUsers) {
    if (!profiles[su.user_id]) {
      profiles[su.user_id] = { ...su, verification: { status: "verified", sent_at: su.created_at, verified_at: su.created_at }, updated_at: su.created_at };
      addedSeed = true;
    }
  }
  for (const p of Object.values(profiles)) {
    if (!p.verified) {
      p.verified = true;
      p.verification = { ...(p.verification || {}), status: "verified", verified_at: p.verification?.verified_at || new Date().toISOString() };
      addedSeed = true;
    }
  }
  if (addedSeed) saveProfiles();
}

function saveProfiles() {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ profiles, currentUserId }));
}

async function loadExternalData() {
  try {
    const res = await fetch("./data.json", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data.nodeRegistry && Object.keys(data.nodeRegistry).length) nodeRegistry = data.nodeRegistry;
    if (Array.isArray(data.ckData) && data.ckData.length) ckData = data.ckData;
  } catch (_) {}
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || readLegacyStateRaw();
    if (!raw) return;
    const s = JSON.parse(raw);
    if (Array.isArray(s.ckData) && s.ckData.length) ckData = s.ckData;
    if (s.nodeRegistry && Object.keys(s.nodeRegistry).length) nodeRegistry = s.nodeRegistry;
    if (s.currentLang) currentLang = s.currentLang;
    if (typeof s.currentIdx === "number") currentIdx = Math.min(Math.max(0, s.currentIdx), ckData.length - 1);
    if (s.rewardPolicy) rewardPolicy = s.rewardPolicy;
    if (Array.isArray(s.vaultIds)) vaultIds = new Set(s.vaultIds);
    if (s.nodePositions) nodePositions = s.nodePositions;
  } catch (e) { console.warn("상태 복원 실패:", e); }
}

function saveState() {
  const ver =
    (typeof YEONJI_VERSION !== "undefined" && YEONJI_VERSION) ||
    window.YEONJI_VERSION ||
    "0.9.6.9";  
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    version: YEONJI_VERSION,
    ckData, nodeRegistry, currentLang, currentIdx, rewardPolicy,
    vaultIds: Array.from(vaultIds),
    nodePositions
  }));
  window.YEONJI_BUS?.emit("state:saved", { version: YEONJI_VERSION, count: ckData.length });
}

function getNodeDisp(nodeId) {
  const n = nodeRegistry[nodeId];
  if (!n) return nodeId || "-";
  return n.labels?.[currentLang]?.disp || n.labels?.ko?.disp || n.disambiguation || nodeId;
}

function getNodeCounts() {
  const counts = {};
  for (const ck of ckData) {
    for (const id of [ck.a, ck.m, ck.b]) if (id) counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

function isCkVerified(ck) {
  return rewardPolicy === "unconditional" ? true : ((ck.likes || 0) - (ck.dislikes || 0) > 3);
}

function computePointsByAuthor() {
  const map = new Map();
  const ensure = (key, nickname, level, verified) => {
    if (!map.has(key)) map.set(key, { key, nickname, level: Number(level) || 1, verified: Boolean(verified), count: 0, points: 0 });
    return map.get(key);
  };
  for (const p of Object.values(profiles)) ensure(p.user_id, p.nickname, p.level || 1, p.verified);
  for (const ck of ckData) {
    const key = ck.author_id || ck.author || "anon";
    const prof = profiles[ck.author_id];
    const entry = ensure(key, prof ? prof.nickname : (ck.author || "익명"), prof ? (prof.level || 1) : (ck.author_level || 1), prof ? prof.verified : false);
    entry.count += 1;
    if (isCkVerified(ck)) entry.points += 30;
  }
  return Array.from(map.values()).sort((a, b) => b.points - a.points || b.count - a.count || a.nickname.localeCompare(b.nickname, "ko"));
}

function openAuthModal() {
  const u = getCurrentUser();
  document.getElementById("authEmail").value = u ? u.email : "";
  document.getElementById("authNick").value = u ? u.nickname : "";
  document.getElementById("authError").textContent = "";
  document.getElementById("authModal").classList.add("open");
}

async function saveAccount() {
  const email = normalizeEmail(document.getElementById("authEmail").value);
  const nickname = (document.getElementById("authNick").value || "").trim();
  const userId = generateUserId(email);
  let level = profiles[userId] ? (Number(profiles[userId].level) || 1) : 1;
  const errEl = document.getElementById("authError");
  if (!isValidEmail(email)) { errEl.textContent = "올바른 이메일 형식을 입력해 주세요."; return; }
  if (nickname.length < 2 || nickname.length > 16) { errEl.textContent = "닉네임은 2~16자로 입력해 주세요."; return; }
  if (Object.values(profiles).some(p => p.email !== email && p.nickname.toLowerCase() === nickname.toLowerCase())) {
    errEl.textContent = "이미 사용 중인 닉네임입니다."; return;
  }
  const now = new Date().toISOString();
  const existing = profiles[userId];
  profiles[userId] = {
    user_id: userId, email, nickname, level,
    verified: existing ? Boolean(existing.verified) : false,
    verification: existing?.verification || { status: "unverified", sent_at: null, verified_at: null },
    created_at: existing?.created_at || now, updated_at: now
  };
  currentUserId = userId;
  if (hasSupabaseConfig()) {
    const dbProf = await syncProfileFromSupabase(userId);
    if (dbProf) {
      level = Number(dbProf.level) || level;
      profiles[userId].email = email;
      profiles[userId].nickname = dbProf.nickname || nickname;
    }
  }
  saveProfiles();
  closeModal("authModal");
  renderBrandLogos();
  renderAuthHeader();
  renderAll();
  toast(`${profiles[userId].nickname} (${getLevelLabel(level)}) 계정으로 연결되었습니다.`);
}

function logoutUser() {
  currentUserId = null;
  saveProfiles();
  closeModal("authModal");
  renderAuthHeader();
  toast("로그아웃되었습니다.");
}

function renderAuthHeader() {
  const u = getCurrentUser();
  const btn = document.getElementById("authBtn");
  const lvBadge = document.getElementById("sessionLevelBadge");
  const vBadge = document.getElementById("sessionUserBadge");
  const addBtn = document.getElementById("addCkBtn");
  const logoutBtn = document.getElementById("logoutHeaderBtn");
  const adminTab = document.getElementById("adminTabBtn");
  if (addBtn) {
    addBtn.classList.toggle("btn-locked", !u);
    addBtn.title = u ? "새 스토리 등록" : "로그인이 필요합니다";
  }
  if (logoutBtn) logoutBtn.style.display = u ? "inline-flex" : "none";
  if (adminTab) adminTab.style.display = isAdminUser(u) ? "inline-flex" : "none";
  if (!u) {
    btn.textContent = "계정 등록/로그인";
    lvBadge.style.display = "none";
    vBadge.style.display = "none";
    if (document.getElementById("view-admin")?.classList.contains("active")) switchView("quiz");
    return;
  }
  btn.textContent = `계정 · ${u.nickname}`;
  lvBadge.style.display = "inline-flex"; lvBadge.textContent = getLevelLabel(u.level);
  vBadge.style.display = "inline-flex";
  vBadge.className = "pill " + (u.verified ? "verified" : "unverified");
  vBadge.textContent = u.verified ? "인증됨" : "미인증";
}

function getRoleInputId(role) { return role === "a" ? "ckA" : (role === "m" ? "ckM" : "ckB"); }
function getRoleBoxId(role) { return role === "a" ? "disambigA" : (role === "m" ? "disambigM" : "disambigB"); }

function ensureNewNodeMeta(role, rawVal) {
  const ctx = `${document.getElementById("ckHook")?.value.trim() || ""} ${document.getElementById("ckStory")?.value.trim() || ""}`.trim();
  const guess = classifyNodeHeuristic(rawVal, ctx);
  if (!newNodeDomain[role]) newNodeDomain[role] = guess.domains[0] || BOOK_DOMAINS[0];
  if (!newNodeKind[role]) newNodeKind[role] = guess.kind || "concept";
}

function syncRoleTaxonomyToPending(role, rawVal) {
  if (!rawVal) return;
  ensureNewNodeMeta(role, rawVal);
  pendingTaxonomy[role] = { role, label: rawVal, domains: [newNodeDomain[role]], kind: newNodeKind[role], source: "manual" };
}

function findMatchingNodes(query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return [];
  return Object.entries(nodeRegistry).flatMap(([id, n]) => {
    ensureNodeTaxonomy(n);
    const disp = (n.labels?.ko?.disp || n.disambiguation || id).trim();
    const aliases = Array.isArray(n.aliases) ? n.aliases : [];
    return (disp.toLowerCase() === q || disp.toLowerCase().includes(q) || aliases.some(a => String(a).toLowerCase().includes(q)))
      ? [{ id, disp, disambiguation: n.disambiguation || "", domains: n.domains || [], kind: n.kind || "concept" }] : [];
  });
}

function renderDisambigBox(role) {
  const box = document.getElementById(getRoleBoxId(role));
  const rawVal = document.getElementById(getRoleInputId(role))?.value.trim() || "";
  if (!box) return;
  if (!rawVal) { box.style.display = "none"; box.innerHTML = ""; return; }
  const matches = findMatchingNodes(rawVal);
  const chosenId = selectedNodeIds[role];
  const disVal = newNodeDisambig[role] || "";
  let html = `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px; flex-wrap:wrap;">`;
  if (forceNewNodeRole[role] || matches.length === 0) {
    ensureNewNodeMeta(role, rawVal);
    const domOpts = BOOK_DOMAINS.map(d => `<option value="${d}"${d === newNodeDomain[role] ? " selected" : ""}>${d}</option>`).join("");
    const kindOpts = ENTITY_KINDS.map(k => `<option value="${k.id}"${k.id === newNodeKind[role] ? " selected" : ""}>${k.label}</option>`).join("");
    html += `<span class="pill unverified">${matches.length === 0 ? "새 역(노드) 등록" : "새 의미로 분기"}</span>`;
    if (matches.length > 0) html += `<button class="btn" type="button" style="padding:2px 7px;font-size:0.74rem;" onclick="cancelForceNewNode('${role}')">기존 후보 보기</button>`;
    html += `</div><div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-bottom:6px;"><label style="display:flex; flex-direction:column; gap:3px; font-size:0.74rem; color:var(--muted);">분야(1층 서적분류)<select onchange="setNewNodeDomain('${role}', this.value)" style="width:100%; background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:6px; padding:5px 7px; font-size:0.8rem;">${domOpts}</select></label><label style="display:flex; flex-direction:column; gap:3px; font-size:0.74rem; color:var(--muted);">성격(2층 개체 성격)<select onchange="setNewNodeKind('${role}', this.value)" style="width:100%; background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:6px; padding:5px 7px; font-size:0.8rem;">${kindOpts}</select></label></div><input type="text" placeholder="의미 구분(선택 · 동음이의어 구별용)" value="${disVal.replace(/"/g, "&quot;")}" oninput="setNewNodeDisambig('${role}', this.value)" style="width:100%; background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:6px; padding:5px 8px; font-size:0.8rem;" />`;
  } else if (chosenId && matches.some(m => m.id === chosenId)) {
    const m0 = matches.find(m => m.id === chosenId);
    const pt = pendingTaxonomy[role];
    const curDom = (pt && pt.label === m0.disp && pt.domains?.[0]) ? pt.domains[0] : (m0.domains?.[0] || BOOK_DOMAINS[0]);
    const curKind = (pt && pt.label === m0.disp && pt.kind) ? pt.kind : (m0.kind || "concept");
    const domOpts = BOOK_DOMAINS.map(d => `<option value="${d}"${d === curDom ? " selected" : ""}>${d}</option>`).join("");
    const kindOpts = ENTITY_KINDS.map(k => `<option value="${k.id}"${k.id === curKind ? " selected" : ""}>${k.label}</option>`).join("");
    html += `<div><span class="pill verified">기존 노드 연결</span> <strong>${m0.disp}</strong> <span class="muted">(${m0.disambiguation || "설명 없음"})</span> <span class="pill">${getEntityKindLabel(curKind)} · ${curDom}</span></div><button class="btn" type="button" style="padding:2px 7px;font-size:0.74rem;" onclick="startForceNewNode('${role}')">+ 다른 의미로 추가</button></div><div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:6px;"><label style="display:flex; flex-direction:column; gap:3px; font-size:0.74rem; color:var(--muted);">분야(1층 서적분류)<select onchange="setExistingNodeTaxonomy('${role}', '${m0.id}', 'domain', this.value)" style="width:100%; background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:6px; padding:5px 7px; font-size:0.8rem;">${domOpts}</select></label><label style="display:flex; flex-direction:column; gap:3px; font-size:0.74rem; color:var(--muted);">성격(2층 개체 성격)<select onchange="setExistingNodeTaxonomy('${role}', '${m0.id}', 'kind', this.value)" style="width:100%; background:var(--panel); color:var(--text); border:1px solid var(--border); border-radius:6px; padding:5px 7px; font-size:0.8rem;">${kindOpts}</select></label></div>`;
  } else {
    html += `<span class="pill level">중의어 후보 ${matches.length}개 · 선택 필요</span><button class="btn" type="button" style="padding:2px 7px;font-size:0.74rem;" onclick="startForceNewNode('${role}')">+ 새 의미로 추가</button></div><div style="display:flex; flex-direction:column; gap:4px;">` +
      matches.map(m => `<button type="button" class="btn ${chosenId === m.id ? "btn-primary" : ""}" style="text-align:left; padding:5px 8px; font-size:0.8rem;" onclick="selectExistingNode('${role}', '${m.id}')"><strong>${m.disp}</strong> · ${m.disambiguation || "의미 미기재"}</button>`).join("") + `</div>`;
  }
  box.innerHTML = html;
  box.style.display = "block";
}

function onCkNodeInput(role) {
  const val = document.getElementById(getRoleInputId(role))?.value.trim() || "";
  forceNewNodeRole[role] = false; newNodeDomain[role] = ""; newNodeKind[role] = "";
  const exact = findMatchingNodes(val).filter(m => m.disp === val);
  selectedNodeIds[role] = exact.length === 1 ? exact[0].id : null;
  if (!selectedNodeIds[role] && val) syncRoleTaxonomyToPending(role, val);
  renderDisambigBox(role); runAiClassificationPreview();
}
function selectExistingNode(role, nodeId) {
  selectedNodeIds[role] = nodeId; forceNewNodeRole[role] = false;
  const n = nodeRegistry[nodeId];
  if (n) { ensureNodeTaxonomy(n); document.getElementById(getRoleInputId(role)).value = n.labels?.ko?.disp || nodeId; newNodeDomain[role] = n.domains?.[0] || ""; newNodeKind[role] = n.kind || ""; }
  renderDisambigBox(role); runAiClassificationPreview();
}
function startForceNewNode(role) {
  const val = document.getElementById(getRoleInputId(role))?.value.trim() || "";
  forceNewNodeRole[role] = true; selectedNodeIds[role] = null; newNodeDomain[role] = ""; newNodeKind[role] = "";
  if (val) syncRoleTaxonomyToPending(role, val);
  renderDisambigBox(role); runAiClassificationPreview();
}
function cancelForceNewNode(role) { forceNewNodeRole[role] = false; renderDisambigBox(role); }
function setNewNodeDisambig(role, val) { newNodeDisambig[role] = val; }
function setNewNodeDomain(role, val) { newNodeDomain[role] = val; syncRoleTaxonomyToPending(role, document.getElementById(getRoleInputId(role))?.value.trim() || ""); runAiClassificationPreview(); }
function setNewNodeKind(role, val) { newNodeKind[role] = val; syncRoleTaxonomyToPending(role, document.getElementById(getRoleInputId(role))?.value.trim() || ""); runAiClassificationPreview(); }
function setExistingNodeTaxonomy(role, nodeId, field, val) {
  const n = nodeRegistry[nodeId]; if (!n) return; ensureNodeTaxonomy(n);
  const label = n.labels?.ko?.disp || nodeId;
  const nextDom = field === "domain" ? val : (pendingTaxonomy[role]?.domains?.[0] || n.domains?.[0] || BOOK_DOMAINS[0]);
  const nextKind = field === "kind" ? val : (pendingTaxonomy[role]?.kind || n.kind || "concept");
  pendingTaxonomy[role] = { role, label, domains: [nextDom], kind: nextKind, source: "manual" };
  newNodeDomain[role] = nextDom; newNodeKind[role] = nextKind;
  renderDisambigBox(role); runAiClassificationPreview();
}

function resolveNodeForRole(role, name) {
  const trimmed = (name || "").trim();
  if (!forceNewNodeRole[role] && selectedNodeIds[role] && nodeRegistry[selectedNodeIds[role]]) return selectedNodeIds[role];
  if (!forceNewNodeRole[role]) {
    const exact = findMatchingNodes(trimmed).filter(m => m.disp === trimmed);
    if (exact.length === 1) return exact[0].id;
    if (exact.length > 1) return null;
  }
  const cls = classifyNodeHeuristic(trimmed, newNodeDisambig[role] || "");
  const chosenDomain = newNodeDomain[role] || cls.domains[0] || "인문";
  const chosenKind = newNodeKind[role] || cls.kind || "concept";
  const id = "node_" + trimmed.toLowerCase().replace(/[^a-z0-9가-힣]+/g, "_") + "_" + Date.now().toString(36).slice(-3) + "_" + role;
  nodeRegistry[id] = {
    origin_lang: "ko",
    disambiguation: (newNodeDisambig[role] || "").trim() || (forceNewNodeRole[role] ? `${chosenDomain} · ${getEntityKindLabel(chosenKind)}` : "사용자 등록 노드"),
    aliases: [], domains: [chosenDomain], kind: chosenKind,
    group_source: (newNodeDomain[role] || newNodeKind[role]) ? "manual" : cls.source,
    labels: { ko: { disp: trimmed } }
  };
  return id;
}

function openAddModal(editId = null) {
  const u = getCurrentUser();
  if (!u) { toast("로그인이 필요합니다."); openAuthModal(); return; }
  editingCkId = editId;
  selectedNodeIds = { a: null, m: null, b: null }; forceNewNodeRole = { a: false, m: false, b: false };
  newNodeDisambig = { a: "", m: "", b: "" }; newNodeDomain = { a: "", m: "", b: "" }; newNodeKind = { a: "", m: "", b: "" };
  pendingTaxonomy = { a: null, m: null, b: null };
  ["disambigA", "disambigM", "disambigB"].forEach(id => { const el = document.getElementById(id); if (el) { el.style.display = "none"; el.innerHTML = ""; } });
  if (editId) {
    const ck = ckData.find(c => c.id === editId); if (!ck) return;
    document.getElementById("ckModalTitle").textContent = "스토리 수정";
    document.getElementById("ckA").value = getNodeDisp(ck.a); document.getElementById("ckM").value = getNodeDisp(ck.m); document.getElementById("ckB").value = getNodeDisp(ck.b);
    document.getElementById("ckHook").value = ck.hook || ""; document.getElementById("ckHint").value = ck.hint || ""; document.getElementById("ckStory").value = ck.story || "";
    for (const role of ["a", "m", "b"]) {
      const nid = ck[role]; const n = nid ? nodeRegistry[nid] : null;
      if (n) { ensureNodeTaxonomy(n); selectedNodeIds[role] = nid; pendingTaxonomy[role] = { role, label: n.labels?.ko?.disp || nid, domains: [...(n.domains || ["인문"])], kind: n.kind || "concept", source: n.group_source || "manual" }; renderDisambigBox(role); }
    }
  } else {
    document.getElementById("ckModalTitle").textContent = "새 스토리 등록";
    ["ckA", "ckM", "ckB", "ckHook", "ckHint", "ckStory"].forEach(id => document.getElementById(id).value = "");
  }
  runAiClassificationPreview();
  document.getElementById("addModal").classList.add("open");
}

function setBookDomainFilter(val) { bookDomainFilter = val || ""; renderDomains(); }
function setEntityKindFilter(val) { entityKindFilter = val || ""; renderDomains(); }
function setNodeConnFilter(val) { nodeConnFilter = val || "connected"; renderDomains(); }
function resetTaxonomyFilters() {
  bookDomainFilter = ""; entityKindFilter = ""; nodeConnFilter = "connected";
  if (document.getElementById("domainBookFilter")) document.getElementById("domainBookFilter").value = "";
  if (document.getElementById("domainKindFilter")) document.getElementById("domainKindFilter").value = "";
  if (document.getElementById("nodeConnFilter")) document.getElementById("nodeConnFilter").value = "connected";
  renderDomains();
}

async function deleteDetachedNode(nodeId) {
  if (!isAdminUser()) { toast("미연결 역 정리는 관리자(Lv.4 이상)만 가능합니다."); return; }
  if ((getNodeCounts()[nodeId] || 0) > 0) { toast("연결된 스토리가 있어 삭제할 수 없습니다."); return; }
  const label = getNodeDisp(nodeId);
  if (!confirm(`미연결 역 '${label}' (스토리 0개)을(를) 정리(삭제)할까요?`)) return;
  delete nodeRegistry[nodeId]; delete nodePositions[nodeId]; delete singlePositions[nodeId];
  saveState(); await sbDeleteNode(nodeId); renderDomains();
  toast(`미연결 역 '${label}'을(를) 정리했습니다.`);
}

function runAiClassificationPreview() {
  const ctx = `${document.getElementById("ckHook")?.value.trim() || ""} ${document.getElementById("ckStory")?.value.trim() || ""}`.trim();
  const targetCk = editingCkId ? ckData.find(c => c.id === editingCkId) : null;
  for (const role of ["a", "m", "b"]) {
    const name = document.getElementById(getRoleInputId(role))?.value.trim() || "";
    if (!name) { pendingTaxonomy[role] = null; continue; }
    const existingNode = targetCk?.[role] ? nodeRegistry[targetCk[role]] : null;
    const base = classifyNodeHeuristic(name, ctx);
    pendingTaxonomy[role] = (pendingTaxonomy[role] && pendingTaxonomy[role].label === name)
      ? pendingTaxonomy[role]
      : { role, label: name, domains: existingNode?.domains?.length ? [...existingNode.domains] : base.domains, kind: existingNode?.kind || base.kind, source: existingNode?.group_source || "ai" };
  }
  const chipContainer = document.getElementById("aiClassifyChips");
  if (!chipContainer) return;
  const slots = [pendingTaxonomy.a, pendingTaxonomy.m, pendingTaxonomy.b].filter(Boolean);
  chipContainer.innerHTML = slots.length ? slots.map(s => `<div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-bottom:6px;"><span class="pill level">${s.role.toUpperCase()}: ${s.label}</span><span class="pill verified">성격: ${getEntityKindLabel(s.kind)}</span><span class="pill">분야: ${(s.domains || []).join(", ") || "미분류"}</span><button class="btn" type="button" style="padding:2px 7px;font-size:0.75rem;" onclick="cycleSlotKind('${s.role}')">성격 변경</button><button class="btn" type="button" style="padding:2px 7px;font-size:0.75rem;" onclick="cycleSlotDomain('${s.role}')">분야 변경</button></div>`).join("") : "역 이름과 스토리를 입력하면 A·★M·B 분류 칩이 표시됩니다.";
}

function cycleSlotKind(role) {
  const s = pendingTaxonomy[role]; if (!s) return;
  const idx = ENTITY_KINDS.findIndex(k => k.id === s.kind);
  s.kind = ENTITY_KINDS[(idx + 1) % ENTITY_KINDS.length].id; s.source = "manual"; newNodeKind[role] = s.kind;
  renderDisambigBox(role); runAiClassificationPreview();
}
function cycleSlotDomain(role) {
  const s = pendingTaxonomy[role]; if (!s) return;
  const next = BOOK_DOMAINS[(BOOK_DOMAINS.indexOf(s.domains?.[0] || BOOK_DOMAINS[0]) + 1) % BOOK_DOMAINS.length];
  s.domains = [next]; s.source = "manual"; newNodeDomain[role] = next;
  renderDisambigBox(role); runAiClassificationPreview();
}

async function submitCk() {
  const u = getCurrentUser(); if (!u) { toast("로그인이 필요합니다."); return openAuthModal(); }
  if (editingCkId) {
    const target = ckData.find(c => c.id === editingCkId);
    if (target && !canEditCk(target, u)) {
      toast("작성자 본인 또는 관리자(Lv.4)만 수정할 수 있습니다.");
      return;
    }
  }
  const aName = document.getElementById("ckA").value.trim(), mName = document.getElementById("ckM").value.trim(), bName = document.getElementById("ckB").value.trim();
  if (!aName || !mName || !bName) { toast("출발·환승·도착 역을 모두 입력해 주세요."); return; }
  const a = resolveNodeForRole("a", aName), m = resolveNodeForRole("m", mName), b = resolveNodeForRole("b", bName);
  if (!a || !m || !b) { toast("중의어 후보를 선택하거나 새 의미로 추가해 주세요."); return; }
  const story = document.getElementById("ckStory").value.trim();
  for (const [role, nodeId] of [["a", a], ["m", m], ["b", b]]) {
    const pt = pendingTaxonomy[role];
    if (pt && nodeRegistry[nodeId]) {
      nodeRegistry[nodeId].domains = pt.domains?.length ? pt.domains : classifyNodeHeuristic(pt.label, story).domains;
      nodeRegistry[nodeId].kind = pt.kind || classifyNodeHeuristic(pt.label, story).kind;
      nodeRegistry[nodeId].group_source = pt.source || "ai";
    }
  }
  const hook = document.getElementById("ckHook").value.trim() || `${getNodeDisp(a)}—${getNodeDisp(m)}—${getNodeDisp(b)}`;
  const hint = document.getElementById("ckHint").value.trim();
  if (editingCkId) {
    const idx = ckData.findIndex(c => c.id === editingCkId);
    if (idx !== -1) { ckData[idx] = { ...ckData[idx], a, m, b, hook, hint, story }; currentIdx = idx; }
  } else {
    ckData.push({ id: "ck_" + Date.now().toString(36), a, m, b, hook, hint, story, author_id: u.user_id, author: u.nickname, author_level: u.level || 1, likes: 0, dislikes: 0, comments: [] });
    currentIdx = ckData.length - 1;
  }
  editingCkId = null; ensureGlobalPositions();
  const savedCk = ckData[currentIdx];
  const dbOk = savedCk && hasSupabaseConfig() ? await upsertCkToSupabase(savedCk) : true;
  saveState(); closeModal("addModal"); renderActiveView();
  if (dbOk) toast("스토리가 저장되었습니다.");
}

async function deleteCk(id) {
  const u = getCurrentUser(); if (!u) { toast("로그인이 필요합니다."); return openAuthModal(); }
  const target = ckData.find(c => c.id === id); if (!target || !canEditCk(target, u)) { toast("권한이 없습니다."); return; }
  if (!confirm("이 스토리를 삭제할까요?")) return;
  ckData = ckData.filter(c => c.id !== id); vaultIds.delete(id);
  currentIdx = Math.max(0, Math.min(currentIdx, ckData.length - 1));
  const dbOk = hasSupabaseConfig() ? await deleteCkFromSupabase(id) : true;
  saveState(); renderActiveView();
  if (dbOk) toast("스토리가 삭제되었습니다.");
}
async function voteCk(id, delta) {
  const ck = ckData.find(c => c.id === id); if (!ck) return;
  if (delta > 0) ck.likes = (ck.likes || 0) + 1; else ck.dislikes = (ck.dislikes || 0) + 1;
  saveState(); if (hasSupabaseConfig()) await upsertCkToSupabase(ck); renderActiveView();
}
async function toggleVault(id) {
  const added = !vaultIds.has(id);
  if (added) vaultIds.add(id); else vaultIds.delete(id);
  saveState(); if (hasSupabaseConfig()) await pushVaultToSupabase(id, added); renderActiveView();
}
async function addComment() {
  const ck = ckData[currentIdx]; if (!ck) return;
  const u = getCurrentUser(); const input = document.getElementById("commentInput");
  const text = input.value.trim(); if (!text) return;
  ck.comments = ck.comments || [];
  ck.comments.push({ author_id: u ? u.user_id : null, author: u ? u.nickname : "방문자", author_level: u ? (u.level || 1) : 1, verified: u ? u.verified : false, text, created_at: new Date().toISOString() });
  const lastComment = ck.comments[ck.comments.length - 1];
  input.value = ""; saveState(); if (lastComment && hasSupabaseConfig()) await pushCommentToSupabase(ck.id, lastComment); renderStory();
}
function exportDataJson() {
  const payload = { version: YEONJI_VERSION, exported_at: new Date().toISOString(), nodeRegistry, ckData };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "data.json";
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  toast("data.json이 다운로드되었습니다.");
}
function togglePolicy() {
  rewardPolicy = rewardPolicy === "unconditional" ? "verified" : "unconditional";
  document.getElementById("policyToggle").textContent = rewardPolicy === "unconditional" ? "초기: 무조건 지급" : "검증: (좋아요-별로)>3";
  saveState(); renderHof();
}
function resetLocalData() {
  if (!confirm("로컬 상태(스토리·창고·지도배치)를 초기화할까요? 계정 프로필은 유지됩니다.")) return;
  clearAllStateKeys(); location.reload();
}
function closeModal(id) { document.getElementById(id).classList.remove("open"); }

document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
});
document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
  backdrop.addEventListener("click", e => { if (e.target === backdrop) backdrop.classList.remove("open"); });
});

window.YEONJI_BUS?.on?.("ck:rendered", () => {
  if (!window.YEONJI_FLAGS?.addon_taxonomy_assist) return;
  for (const n of Object.values(nodeRegistry)) ensureNodeTaxonomy(n);
});    