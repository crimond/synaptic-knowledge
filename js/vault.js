/* js/vault.js — 연지 v0.9.6.9 · FLAGS / EVENT BUS / SUPABASE / PROFILES / VAULT SYNC */
window.YEONJI_FLAGS = Object.assign({
  addon_taxonomy_assist: true,
  addon_i18n_labels: true,
  addon_media_embeds: false,
  addon_station_ui: true
}, window.YEONJI_FLAGS || {});

window.YEONJI_BUS = window.YEONJI_BUS || (() => {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event)?.delete(fn);
    },
    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        try { fn(payload); } catch (e) { console.warn("[YEONJI_BUS]", event, e); }
      }
    }
  };
})();

// --- Supabase 연동 설정 ---
// Supabase 대시보드 > Project Settings > API 에서 Project URL과 anon(public) key를 확인해 입력하세요.
const DEFAULT_SB_URL = "https://kgnhshjipqtmkvyvhzgc.supabase.co";
const DEFAULT_SB_ANON_KEY = "sb_publishable_IKcPMSDjH02JDx3sQwrK2Q_KyV-fFbu";
const SUPABASE_CONFIG = {
  url: window.YEONJI_SUPABASE_URL || localStorage.getItem("yeonji_sb_url") || DEFAULT_SB_URL,
  anonKey: window.YEONJI_SUPABASE_ANON_KEY || localStorage.getItem("yeonji_sb_anon_key") || DEFAULT_SB_ANON_KEY
};
let supabaseConnected = false;

const STORAGE_KEY = "yeonji_ck_state_v0_9_6_5";
const LEGACY_STATE_KEY = "yeonji_ck_state_v0_9_6_4";
const PROFILE_STORAGE_KEY = "yeonji_profiles_v0_7_6";

function hasSupabaseConfig() {
  return Boolean(
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.anonKey &&
    !SUPABASE_CONFIG.anonKey.includes("여기에_Supabase_anon")
  );
}

function setSupabaseStatus(connected, label) {
  supabaseConnected = connected;
  const el = document.getElementById("sbStatusBadge");
  if (!el) return;
  el.className = "pill " + (connected ? "verified" : "unverified");
  el.textContent = label || (connected ? "DB: Supabase 연결됨" : (hasSupabaseConfig() ? "DB: 연결오류" : "DB: 로컬모드(미설정)"));
}

async function sbFetch(path, options = {}) {
  if (!hasSupabaseConfig()) return null;
  const baseUrl = SUPABASE_CONFIG.url.replace(/\/+$/, "");
  const headers = {
    apikey: SUPABASE_CONFIG.anonKey,
    Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  const res = await fetch(`${baseUrl}/rest/v1/${path}`, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Supabase ${res.status}: ${errText}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function loadProfiles() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY) || localStorage.getItem("yeonji_profiles_v1");
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const map = parsed.profiles && typeof parsed.profiles === "object" ? parsed.profiles : parsed;
      window.profiles = map;
      try { if (typeof profiles !== "undefined") profiles = map; } catch (_) {}
      return map;
    }
  } catch (err) {
    console.warn("[vault] loadProfiles fallback:", err);
  }
  if (typeof window.profiles === "undefined") {
    window.profiles = {};
  }
  return window.profiles;
}

function saveProfiles() {
  try {
    const current = (typeof profiles !== "undefined" && profiles) || window.profiles || {};
    const map = current && current.profiles && typeof current.profiles === "object" ? current.profiles : current;
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ profiles: map }));
  } catch (err) {
    console.warn("[vault] saveProfiles failed:", err);
  }
}

function setVaultIdsEverywhere(ids) {
  const cleanIds = [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))];
  const nextSet = new Set(cleanIds);

  window.vaultIds = cleanIds;
  window.vaultIdSet = nextSet;
  try {
    if (typeof vaultIds !== "undefined") vaultIds = nextSet;
  } catch (_) {}

  return cleanIds;
}

function getVaultIdsEverywhere() {
  const sources = [
    typeof vaultIds !== "undefined" ? vaultIds : null,
    window.vaultIdSet,
    window.vaultIds
  ];

  for (const src of sources) {
    if (!src) continue;
    if (src instanceof Set && src.size) return [...src];
    if (Array.isArray(src) && src.length) return [...new Set(src.filter(Boolean))];
  }
  return [];
}

function syncVaultTabBadge(count) {
  const safeCount = Math.max(0, Number(count) || 0);
  const targets = [
    document.querySelector('[data-tab="vault"]'),
    ...Array.from(document.querySelectorAll("button, [role='tab']")).filter((el) =>
      /^창고\s*\(/.test((el.textContent || "").trim())
    )
  ].filter(Boolean);

  for (const el of new Set(targets)) {
    const textNode = Array.from(el.childNodes).find(
      (n) => n.nodeType === Node.TEXT_NODE && /창고\s*\(/.test(n.textContent || "")
    );
    if (textNode) {
      textNode.textContent = textNode.textContent.replace(/창고\s*\(\d+\)/, `창고 (${safeCount})`);
    } else if (/^창고\s*\(/.test((el.textContent || "").trim())) {
      el.textContent = `창고 (${safeCount})`;
    }
  }
}

async function syncProfileFromSupabase(userId) {
  if (!hasSupabaseConfig() || !userId) return null;
  try {
    const rows = await sbFetch(
      `profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,nickname,level,verified,updated_at`
    );
    if (Array.isArray(rows) && rows.length > 0) {
      const r = rows[0];
      const rawProfiles = loadProfiles() || {};
      const container =
        rawProfiles.profiles && typeof rawProfiles.profiles === "object"
          ? rawProfiles.profiles
          : rawProfiles;

      const existing = container[userId] || {
        user_id: userId,
        email: "",
        created_at: new Date().toISOString()
      };

      container[userId] = {
        ...existing,
        nickname: r.nickname || existing.nickname || "사용자",
        level: Number(r.level) || existing.level || 1,
        verified: typeof r.verified === "boolean" ? r.verified : Boolean(existing.verified),
        updated_at: r.updated_at || new Date().toISOString()
      };

      window.profiles = container;
      try { if (typeof profiles !== "undefined") profiles = container; } catch (_) {}
      saveProfiles();
      return container[userId];
    }
  } catch (err) {
    console.warn("Supabase profiles 조회 실패(RLS/정책 확인 필요):", err);
  }
  return null;
}

async function syncFromSupabase(showToast = false) {
  if (!hasSupabaseConfig()) {
    setSupabaseStatus(false, "DB: 로컬모드(미설정)");
    if (showToast && typeof toast === "function") {
      toast("Supabase URL/anon 키가 아직 설정되지 않아 로컬 모드로 동작 중입니다.");
    }
    return false;
  }
  try {
    const [nodesRows, ckRows, commentRows] = await Promise.all([
      sbFetch("nodes?select=id,origin_lang,disambiguation,aliases,domains,kind,group_source,labels"),
      sbFetch("ck_entries?select=id,a_node,m_node,b_node,hook,hint,story,author_id,author,author_level,likes,dislikes&order=created_at.asc"),
      sbFetch("ck_comments?select=id,ck_id,author_id,author,author_level,verified,text,created_at&order=created_at.asc")
    ]);

    if (Array.isArray(nodesRows)) {
      const nextRegistry = {};
      for (const r of nodesRows) {
        nextRegistry[r.id] = {
          origin_lang: r.origin_lang || "ko",
          disambiguation: (r.id === "node_coffee" && (!r.disambiguation || r.disambiguation === "원두 추출 음료")) ? "사용자 등록 노드" : (r.disambiguation || ""),
          aliases: Array.isArray(r.aliases) ? r.aliases : [],
          domains: Array.isArray(r.domains) ? r.domains : undefined,
          kind: r.kind || undefined,
          group_source: r.group_source || undefined,
          labels: r.labels || { ko: { disp: r.id } }
        };
      }
      window.nodeRegistry = nextRegistry;
      try { if (typeof nodeRegistry !== "undefined") nodeRegistry = nextRegistry; } catch (_) {}
    }

    if (Array.isArray(ckRows)) {
      const commentsByCk = {};
      for (const cm of (commentRows || [])) {
        if (!commentsByCk[cm.ck_id]) commentsByCk[cm.ck_id] = [];
        commentsByCk[cm.ck_id].push({
          author_id: cm.author_id,
          author: cm.author,
          author_level: cm.author_level || 1,
          verified: Boolean(cm.verified),
          text: cm.text,
          created_at: cm.created_at
        });
      }
      const nextCkData = ckRows.map(r => ({
        id: r.id,
        a: r.a_node,
        m: r.m_node,
        b: r.b_node,
        hook: r.hook || "",
        hint: r.hint || "",
        story: r.story || "",
        author_id: r.author_id,
        author: r.author || "익명",
        author_level: r.author_level || 1,
        likes: r.likes || 0,
        dislikes: r.dislikes || 0,
        comments: commentsByCk[r.id] || []
      }));
      window.ckData = nextCkData;
      try { if (typeof ckData !== "undefined") ckData = nextCkData; } catch (_) {}
      if (typeof currentIdx !== "undefined") {
        currentIdx = Math.min(Math.max(0, currentIdx), nextCkData.length - 1);
      }
    }

    const u = typeof getCurrentUser === "function" ? getCurrentUser() : null;
    if (u) {
      const vaultRows = await sbFetch(`vault_items?user_key=eq.${encodeURIComponent(u.user_id)}&select=ck_id`);
      if (Array.isArray(vaultRows)) {
        const syncedIds = setVaultIdsEverywhere(vaultRows.map((v) => v.ck_id));
        syncVaultTabBadge(syncedIds.length);
      }
      await syncProfileFromSupabase(u.user_id);
    }

    if (typeof saveState === "function") saveState();
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    if (typeof renderAuthHeader === "function") renderAuthHeader();
    if (typeof renderAll === "function") renderAll();
    if (typeof window.renderVault === "function") window.renderVault();
    window.YEONJI_BUS.emit("ck:rendered");
    if (showToast && typeof toast === "function") {
      toast("Supabase에서 최신 데이터를 동기화했습니다.");
    }
    return true;
  } catch (err) {
    console.warn("Supabase 동기화 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (showToast && typeof toast === "function") {
      toast("Supabase 연결에 실패해 로컬 캐시를 사용합니다.");
    }
    return false;
  }
}

async function upsertCkToSupabase(ck) {
  if (!hasSupabaseConfig()) return true;
  try {
    const reg = window.nodeRegistry || (typeof nodeRegistry !== "undefined" ? nodeRegistry : {});
    const nodeIds = [ck.a, ck.m, ck.b].filter(Boolean);
    const nodePayload = nodeIds.map(id => {
      const n = reg[id] || { origin_lang: "ko", disambiguation: "", aliases: [], labels: { ko: { disp: id } } };
      if (typeof ensureNodeTaxonomy === "function") ensureNodeTaxonomy(n);
      return {
        id,
        origin_lang: n.origin_lang || "ko",
        disambiguation: n.disambiguation || "",
        aliases: n.aliases || [],
        domains: n.domains || [],
        kind: n.kind || "concept",
        group_source: n.group_source || "rule",
        labels: n.labels || { ko: { disp: id } }
      };
    });
    await sbFetch("nodes?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(nodePayload)
    });
    await sbFetch("ck_entries?on_conflict=id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify([{
        id: ck.id,
        a_node: ck.a,
        m_node: ck.m,
        b_node: ck.b,
        hook: ck.hook || "",
        hint: ck.hint || "",
        story: ck.story || "",
        author_id: ck.author_id || null,
        author: ck.author || "익명",
        author_level: ck.author_level || 1,
        likes: ck.likes || 0,
        dislikes: ck.dislikes || 0
      }])
    });
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    return true;
  } catch (err) {
    console.warn("Supabase CK 저장 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (typeof toast === "function") toast(`⚠️ DB 저장 실패: ${err.message || "연결 오류"} (로컬에는 임시 반영됨)`);
    return false;
  }
}

async function deleteCkFromSupabase(id) {
  if (!hasSupabaseConfig()) return true;
  try {
    await sbFetch(`ck_entries?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    return true;
  } catch (err) {
    console.warn("Supabase CK 삭제 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (typeof toast === "function") toast(`⚠️ DB 삭제 실패: ${err.message || "연결 오류"}`);
    return false;
  }
}

async function sbDeleteNode(nodeId) {
  if (!hasSupabaseConfig()) return true;
  try {
    await sbFetch(`nodes?id=eq.${encodeURIComponent(nodeId)}`, { method: "DELETE" });
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    return true;
  } catch (err) {
    console.warn("Supabase 노드 삭제 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (typeof toast === "function") toast(`⚠️ DB 역(노드) 삭제 실패: ${err.message || "연결 오류"}`);
    return false;
  }
}

async function pushCommentToSupabase(ckId, comment) {
  if (!hasSupabaseConfig()) return true;
  try {
    await sbFetch("ck_comments", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify([{
        ck_id: ckId,
        author_id: comment.author_id,
        author: comment.author,
        author_level: comment.author_level || 1,
        verified: Boolean(comment.verified),
        text: comment.text
      }])
    });
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    return true;
  } catch (err) {
    console.warn("Supabase 댓글 저장 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (typeof toast === "function") toast(`⚠️ DB 댓글 저장 실패: ${err.message || "연결 오류"}`);
    return false;
  }
}

async function pushVaultToSupabase(ckId, add) {
  const u = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  if (!hasSupabaseConfig() || !u) return true;
  try {
    if (add) {
      await sbFetch("vault_items?on_conflict=user_key,ck_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify([{ user_key: u.user_id, ck_id: ckId }])
      });
    } else {
      await sbFetch(`vault_items?user_key=eq.${encodeURIComponent(u.user_id)}&ck_id=eq.${encodeURIComponent(ckId)}`, {
        method: "DELETE"
      });
    }
    setSupabaseStatus(true, "DB: Supabase 연결됨");
    return true;
  } catch (err) {
    console.warn("Supabase 창고 동기화 실패:", err);
    setSupabaseStatus(false, "DB: 연결오류");
    if (typeof toast === "function") toast(`⚠️ DB 창고 동기화 실패: ${err.message || "연결 오류"}`);
    return false;
  }
}

/* 창고(Vault) 스코프 통일 + 유령 ID 정리 + 배지 카운트 동기화 */
(function () {
  "use strict";

  const LEGACY_STATE_KEYS = [
    "yeonji_ck_state_v0_9_6_3",
    "yeonji_ck_state_v0_9_6_2",
    "yeonji_ck_state_v0_9_6_1"
  ];

  function loadCkDataFallback() {
    if (Array.isArray(window.ckData) && window.ckData.length) return window.ckData;
    try {
      if (typeof ckData !== "undefined" && Array.isArray(ckData) && ckData.length) {
        window.ckData = ckData;
        return ckData;
      }
    } catch (_) {}

    const merged = new Map();
    for (const key of LEGACY_STATE_KEYS) {
      try {
        const parsed = JSON.parse(localStorage.getItem(key) || "null");
        for (const item of parsed?.ckData || []) {
          if (item?.id) merged.set(item.id, item);
        }
      } catch (_) {}
    }

    const list = Array.from(merged.values());
    if (list.length) {
      window.ckData = list;
      try { if (typeof ckData !== "undefined") ckData = list; } catch (_) {}
    }
    return list;
  }

  function getActiveProfileRecord() {
    try {
      const raw = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || "null");
      const profilesMap = raw?.profiles;
      if (!profilesMap || typeof profilesMap !== "object") return { raw, profile: null, key: null };

      const activeId =
        window.currentUserId ||
        window.currentProfile?.user_id ||
        localStorage.getItem("yeonji_active_user_id") ||
        Object.keys(profilesMap)[0];

      return { raw, profile: profilesMap[activeId] || null, key: activeId || null };
    } catch (_) {
      return { raw: null, profile: null, key: null };
    }
  }

  function extractVaultIds(profile) {
    if (!profile || typeof profile !== "object") return [];
    const candidates = [profile.vaultIds, profile.vault, profile.savedIds, profile.bookmarks];
    const found = candidates.find((v) => Array.isArray(v));
    return Array.isArray(found) ? [...new Set(found.filter(Boolean))] : [];
  }

  function persistCleanedVaultIds(raw, key, profile, validIds) {
    if (!raw || !key || !profile) return;
    if (Array.isArray(profile.vaultIds)) profile.vaultIds = validIds;
    if (Array.isArray(profile.vault)) profile.vault = validIds;
    if (Array.isArray(profile.savedIds)) profile.savedIds = validIds;
    if (Array.isArray(profile.bookmarks)) profile.bookmarks = validIds;
    raw.profiles[key] = profile;
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(raw));
    } catch (_) {}
  }

  const origRenderVault = typeof window.renderVault === "function" ? window.renderVault : null;

  window.renderVault = function renderVault() {
    const data = loadCkDataFallback();
    const validIdSet = new Set(data.map((item) => item.id));

    const { raw, profile, key } = getActiveProfileRecord();
    const rawVaultIds = extractVaultIds(profile);
    const activeFromState = getVaultIdsEverywhere();
    const mergedIds = [...new Set([...activeFromState, ...rawVaultIds])];
    const cleanedVaultIds = mergedIds.filter((id) => validIdSet.has(id));

    if (rawVaultIds.length && cleanedVaultIds.length !== rawVaultIds.length) {
      persistCleanedVaultIds(raw, key, profile, cleanedVaultIds);
    }

    if (cleanedVaultIds.length) {
      setVaultIdsEverywhere(cleanedVaultIds);
    }

    if (origRenderVault) {
      try {
        if (typeof ckData !== "undefined" && (!Array.isArray(ckData) || !ckData.length)) {
          ckData = data;
        }
      } catch (_) {}
      origRenderVault();
    }

    const container = document.getElementById("vaultListContainer");
    const matchedItems = cleanedVaultIds.length
      ? data.filter((ck) => cleanedVaultIds.includes(ck.id))
      : data.filter((ck) => Boolean(ck.saved || ck.inVault));

    if (container && (!container.children.length || container.textContent.includes("창고에 담긴 CK가 없습니다"))) {
      if (!matchedItems.length) {
        container.innerHTML = `<div class="muted">창고에 담긴 CK가 없습니다.</div>`;
      } else {
        container.innerHTML = matchedItems
          .map(
            (ck) => `
          <div class="card" style="margin-bottom:10px;">
            <strong>${ck.a || ""} — ★ ${ck.m || ""} — ${ck.b || ""}</strong>
            <div class="muted" style="margin-top:4px;">${ck.hook || ""}</div>
          </div>`
          )
          .join("");
      }
    }

    syncVaultTabBadge(matchedItems.length);
  };

  window.YEONJI_VAULT_SYNC = {
    restoreAndClean: () => window.renderVault()
  };
})();