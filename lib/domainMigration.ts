// 旧本番ドメインから新本番ドメインへ、クライアント側の localStorage データを
// URL フラグメント（#migrate=...）および LINE 外部起動時のみクエリ（_lm=...、4,000文字上限）経由で
// 自動引き継ぎ・マージする同期スクリプトと補助関数。

export const LEGACY_HOST = 'chousei-app-ten.vercel.app';
export const NEW_ORIGIN = 'https://www.saikyochousei.app';

const MAX_QUERY_LEN = 4000;

function encodeBase64UrlClient(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function hasNonEmptyRoutineClient(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object') return false;
    return Object.keys(obj).some(k => Array.isArray(obj[k]) && obj[k].length > 0);
  } catch {
    return false;
  }
}

function hasNonEmptyHistoryClient(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length > 0;
  } catch {
    return false;
  }
}

function buildCompactEncodedPayloadClient(maxLen: number): string | null {
  try {
    const payload: Record<string, string> = {};
    let hasAny = false;
    const guestId = localStorage.getItem('deviceGuestId');
    if (guestId) {
      payload.deviceGuestId = guestId;
      hasAny = true;
    }
    const history = localStorage.getItem('hostEventHistory');
    if (hasNonEmptyHistoryClient(history)) {
      payload.hostEventHistory = history!;
      hasAny = true;
    }
    const routine = localStorage.getItem('weeklyRoutine');
    const hasRoutine = hasNonEmptyRoutineClient(routine);
    if (hasRoutine) {
      payload.weeklyRoutine = routine!;
      hasAny = true;
    }
    const mode = localStorage.getItem('routineDetailedMode');
    if (mode === 'true' || (mode === 'false' && hasRoutine)) {
      payload.routineDetailedMode = mode;
      hasAny = true;
    }
    const name = localStorage.getItem('lastGuestName');
    if (name && name.trim().length > 0) {
      payload.lastGuestName = name;
      hasAny = true;
    }
    if (!hasAny) return null;

    let encoded = encodeBase64UrlClient(JSON.stringify(payload));
    if (encoded.length > maxLen) {
      delete payload.hostEventHistory;
      encoded = encodeBase64UrlClient(JSON.stringify(payload));
    }
    if (encoded.length > maxLen) {
      delete payload.weeklyRoutine;
      encoded = encodeBase64UrlClient(JSON.stringify(payload));
    }
    return encoded.length <= maxLen ? encoded : null;
  } catch {
    return null;
  }
}

// LINE 内ブラウザから手動ボタンでデフォルトブラウザを開くときも、
// データがあれば _lm= に載せて引き継げる安全な URL を組み立てる。
export function buildLineExternalBrowserUrl(href: string): string {
  try {
    const url = new URL(href);
    url.searchParams.delete('_lm');
    const lm = typeof window !== 'undefined' ? buildCompactEncodedPayloadClient(MAX_QUERY_LEN) : null;
    if (lm) {
      url.searchParams.set('_lm', lm);
    }
    url.searchParams.set('openExternalBrowser', '1');
    return url.toString();
  } catch {
    const currentUrl = href.split('#')[0];
    const separator = currentUrl.includes('?') ? '&' : '?';
    return currentUrl + separator + 'openExternalBrowser=1';
  }
}

export const DOMAIN_MIGRATION_SCRIPT = `
(function () {
  var LEGACY_HOST = '${LEGACY_HOST}';
  var NEW_ORIGIN = '${NEW_ORIGIN}';
  var HASH_PREFIX = '#migrate=';
  var CHECK_LEGACY_HASH = '#checklegacy=1';
  var NO_LEGACY_HASH = '#nolegacy=1';
  var MIGRATED_FLAG = 'migratedFromLegacy';
  var LINE_CHECKED_FLAG = 'lineLegacyChecked';
  var LINE_IMPORTED_ONLY_FLAG = 'hasLineImportedOnly';
  var TEMP_GUEST_IDS_KEY = 'legacyTempGuestIdsToMerge';
  var SESSION_CHECKED_KEY = 'legacyCheckedOnce';
  var LINE_EXT_TRIED_KEY = 'lineExternalTried';
  var MAX_HASH_LEN = 32000;
  var MAX_QUERY_LEN = 4000;

  var host = window.location.hostname;
  var isLegacyHost = host === LEGACY_HOST;
  var isNewHost = host === 'www.saikyochousei.app' || host === 'saikyochousei.app';
  if (!isLegacyHost && !isNewHost) return;

  var rawSearch = window.location.search || '';
  var rawHash = window.location.hash || '';
  var isOAuthCallback =
    /(?:^|[#&?])(access_token|refresh_token|provider_token|error_description)=/.test(rawHash) ||
    /(?:^|[?&])(code|error_description)=/.test(rawSearch);
  if (isOAuthCallback) {
    if (isLegacyHost) {
      window.location.replace(NEW_ORIGIN + window.location.pathname + rawSearch + rawHash);
    }
    return;
  }

  var isStandalone =
    (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' && navigator.standalone === true);

  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
  var isLineInApp = /Line\\//i.test(ua);
  var isInApp = /Line\\/|Instagram|FBAV|FBAN|Discord|Twitter/i.test(ua);
  var isBot = /Googlebot|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|facebookexternalhit|Twitterbot|Linespider|Slackbot|Discordbot|bot|crawler|spider/i.test(ua);

  function cleanMigrationQuery(search) {
    if (!search) return '';
    var stripped = search
      .replace(/^\\?/, '')
      .split('&')
      .filter(function (part) {
        return part && part.indexOf('openExternalBrowser=') !== 0 && part.indexOf('_lm=') !== 0;
      })
      .join('&');
    return stripped ? '?' + stripped : '';
  }

  function getQueryParam(search, key) {
    if (!search) return null;
    var parts = search.replace(/^\\?/, '').split('&');
    var prefix = key + '=';
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(prefix) === 0) {
        var raw = parts[i].slice(prefix.length);
        try { return decodeURIComponent(raw); } catch (e) { return raw; }
      }
    }
    return null;
  }

  function encodeBase64Url(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    for (var i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }

  function decodeBase64Url(b64u) {
    var b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function hasNonEmptyRoutine(raw) {
    if (typeof raw !== 'string' || raw.length === 0) return false;
    try {
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return false;
      var keys = Object.keys(obj);
      for (var i = 0; i < keys.length; i++) {
        if (Array.isArray(obj[keys[i]]) && obj[keys[i]].length > 0) return true;
      }
    } catch (e) {}
    return false;
  }

  function hasNonEmptyHistory(raw) {
    if (typeof raw !== 'string' || raw.length === 0) return false;
    try {
      var arr = JSON.parse(raw);
      return Array.isArray(arr) && arr.length > 0;
    } catch (e) {}
    return false;
  }

  function hasLocalRealData() {
    if (hasNonEmptyHistory(localStorage.getItem('hostEventHistory'))) return true;
    if (hasNonEmptyRoutine(localStorage.getItem('weeklyRoutine'))) return true;
    var name = localStorage.getItem('lastGuestName');
    if (typeof name === 'string' && name.trim().length > 0) return true;
    return false;
  }

  function addTempGuestIdToMerge(id) {
    if (!id || typeof id !== 'string') return;
    try {
      var raw = localStorage.getItem(TEMP_GUEST_IDS_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) list = [];
      if (list.indexOf(id) === -1) {
        list.push(id);
        localStorage.setItem(TEMP_GUEST_IDS_KEY, JSON.stringify(list));
      }
    } catch (e) {}
  }

  function mergeRoutines(primaryRaw, secondaryRaw) {
    try {
      var primary = primaryRaw ? JSON.parse(primaryRaw) : null;
      var secondary = secondaryRaw ? JSON.parse(secondaryRaw) : null;
      var pValid = primary && typeof primary === 'object';
      var sValid = secondary && typeof secondary === 'object';
      if (!pValid && !sValid) return null;
      if (!pValid) return JSON.stringify(secondary);
      if (!sValid) return JSON.stringify(primary);
      var merged = {};
      for (var dow = 0; dow <= 6; dow++) {
        var pArr = Array.isArray(primary[dow]) ? primary[dow] : [];
        var sArr = Array.isArray(secondary[dow]) ? secondary[dow] : [];
        merged[dow] = pArr.length > 0 ? pArr : sArr;
      }
      return JSON.stringify(merged);
    } catch (e) {
      return primaryRaw || secondaryRaw || null;
    }
  }

  function buildEncodedPayload(maxLen) {
    var payload = {};
    var hasAny = false;
    var guestId = localStorage.getItem('deviceGuestId');
    if (typeof guestId === 'string' && guestId.length > 0) {
      payload.deviceGuestId = guestId;
      hasAny = true;
    }
    var history = localStorage.getItem('hostEventHistory');
    if (hasNonEmptyHistory(history)) {
      payload.hostEventHistory = history;
      hasAny = true;
    }
    var routine = localStorage.getItem('weeklyRoutine');
    var hasRoutine = hasNonEmptyRoutine(routine);
    if (hasRoutine) {
      payload.weeklyRoutine = routine;
      hasAny = true;
    }
    var mode = localStorage.getItem('routineDetailedMode');
    if (mode === 'true' || (mode === 'false' && hasRoutine)) {
      payload.routineDetailedMode = mode;
      hasAny = true;
    }
    var name = localStorage.getItem('lastGuestName');
    if (typeof name === 'string' && name.trim().length > 0) {
      payload.lastGuestName = name;
      hasAny = true;
    }
    if (!hasAny) return null;

    var encoded = encodeBase64Url(JSON.stringify(payload));
    if (encoded.length > maxLen) {
      delete payload.hostEventHistory;
      encoded = encodeBase64Url(JSON.stringify(payload));
    }
    if (encoded.length > maxLen) {
      delete payload.weeklyRoutine;
      encoded = encodeBase64Url(JSON.stringify(payload));
    }
    return encoded.length <= maxLen ? encoded : null;
  }

  function applyIncomingData(rawEncoded, sourceType) {
    var data = JSON.parse(decodeBase64Url(rawEncoded));
    if (!data || typeof data !== 'object') return;

    var alreadyMigrated = localStorage.getItem(MIGRATED_FLAG) === '1';
    var lineOnly = localStorage.getItem(LINE_IMPORTED_ONLY_FLAG) === '1';
    var hasRealDataOnNew = hasLocalRealData();
    var primaryIncoming = sourceType === 'line'
      ? !hasRealDataOnNew
      : (!hasRealDataOnNew || lineOnly || !alreadyMigrated);

    // deviceGuestId: 非採用側のIDも必ず合流キューへ退避し、Supabase 側データも統合する
    var incomingId = (typeof data.deviceGuestId === 'string' && data.deviceGuestId.length > 0) ? data.deviceGuestId : '';
    var curId = localStorage.getItem('deviceGuestId') || '';
    if (incomingId) {
      var shouldReplaceId = !curId ||
        (sourceType === 'line' && !hasRealDataOnNew && !alreadyMigrated) ||
        (sourceType === 'browser' && (!hasRealDataOnNew || lineOnly || !alreadyMigrated));
      if (shouldReplaceId) {
        if (curId && curId !== incomingId) addTempGuestIdToMerge(curId);
        localStorage.setItem('deviceGuestId', incomingId);
      } else if (incomingId !== curId) {
        addTempGuestIdToMerge(incomingId);
      }
    }

    // weeklyRoutine: 曜日ごとに合体（主側の曜日を優先し、空曜日をもう一方で補完）
    var incomingHasRoutine = typeof data.weeklyRoutine === 'string' && hasNonEmptyRoutine(data.weeklyRoutine);
    var curRoutineRaw = localStorage.getItem('weeklyRoutine');
    var curHasRoutine = hasNonEmptyRoutine(curRoutineRaw);
    if (incomingHasRoutine && curHasRoutine) {
      var mergedRoutine = primaryIncoming
        ? mergeRoutines(data.weeklyRoutine, curRoutineRaw)
        : mergeRoutines(curRoutineRaw, data.weeklyRoutine);
      if (mergedRoutine) localStorage.setItem('weeklyRoutine', mergedRoutine);
    } else if (incomingHasRoutine) {
      localStorage.setItem('weeklyRoutine', data.weeklyRoutine);
    }

    // routineDetailedMode: 詳細モード（'true'）の劣化を防止
    var curMode = localStorage.getItem('routineDetailedMode');
    var inMode = data.routineDetailedMode;
    if (inMode === 'true' || curMode === 'true') {
      localStorage.setItem('routineDetailedMode', 'true');
    } else if (inMode === 'false' && (primaryIncoming || curMode === null)) {
      localStorage.setItem('routineDetailedMode', 'false');
    }

    // lastGuestName: 主側を優先し、空ならもう一方で補完
    var inName = typeof data.lastGuestName === 'string' ? data.lastGuestName.trim() : '';
    var curName = (localStorage.getItem('lastGuestName') || '').trim();
    var chosenName = primaryIncoming ? (inName || curName) : (curName || inName);
    if (chosenName) localStorage.setItem('lastGuestName', chosenName);

    // hostEventHistory: タイトル重複を除いて最大5件にマージ
    if (typeof data.hostEventHistory === 'string' && data.hostEventHistory.length > 0) {
      try {
        var incoming = JSON.parse(data.hostEventHistory);
        if (Array.isArray(incoming)) {
          var currentRaw = localStorage.getItem('hostEventHistory');
          var current = currentRaw ? JSON.parse(currentRaw) : [];
          if (!Array.isArray(current)) current = [];
          var seen = {};
          var merged = [];
          var baseList = primaryIncoming ? incoming.concat(current) : current.concat(incoming);
          for (var j = 0; j < baseList.length; j++) {
            var item = baseList[j];
            if (item && typeof item.title === 'string' && !seen[item.title]) {
              seen[item.title] = true;
              merged.push(item);
            }
          }
          localStorage.setItem('hostEventHistory', JSON.stringify(merged.slice(0, 5)));
        }
      } catch (e) {}
    }

    if (sourceType === 'line') {
      if (!alreadyMigrated && !hasRealDataOnNew) {
        localStorage.setItem(LINE_IMPORTED_ONLY_FLAG, '1');
      }
    } else if (sourceType === 'browser') {
      localStorage.removeItem(LINE_IMPORTED_ONLY_FLAG);
      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    }
  }

  // 1) クエリ _lm の先行取り込み（LINE 内ブラウザからのデータ運搬）
  var curSearch = window.location.search || '';
  var rawLm = getQueryParam(curSearch, '_lm');
  if (rawLm) {
    try { applyIncomingData(rawLm, 'line'); } catch (e) {}
  }

  // 2) LINE アプリ内ブラウザの自動処理（旧・新どちらも全ユーザーを救済して外部ブラウザ起動）
  var cleanSearch = cleanMigrationQuery(curSearch);
  if (isLineInApp && !isBot && curSearch.indexOf('openExternalBrowser=1') === -1) {
    if (isLegacyHost) {
      var extTriedLegacy = false;
      try {
        extTriedLegacy = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LINE_EXT_TRIED_KEY) === '1';
      } catch (e) {}
      if (!extTriedLegacy) {
        try { localStorage.setItem(LINE_CHECKED_FLAG, '1'); } catch (e) {}
        try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LINE_EXT_TRIED_KEY, '1'); } catch (e) {}
        var lm = null;
        try { lm = buildEncodedPayload(MAX_QUERY_LEN); } catch (e) {}
        var sepLegacy = cleanSearch ? '&' : '?';
        if (lm) {
          window.location.href = NEW_ORIGIN + window.location.pathname + cleanSearch + sepLegacy + '_lm=' + lm + '&openExternalBrowser=1';
          return;
        }
        window.location.href = 'https://' + LEGACY_HOST + window.location.pathname + cleanSearch + sepLegacy + 'openExternalBrowser=1';
        return;
      }
    } else if (isNewHost) {
      var lineChecked = false;
      try { lineChecked = localStorage.getItem(LINE_CHECKED_FLAG) === '1'; } catch (e) {}
      if (!lineChecked) {
        var canWriteLocal = false;
        try {
          localStorage.setItem(LINE_CHECKED_FLAG, '1');
          canWriteLocal = localStorage.getItem(LINE_CHECKED_FLAG) === '1';
        } catch (e) {}
        if (canWriteLocal) {
          window.location.replace('https://' + LEGACY_HOST + window.location.pathname + cleanSearch + '#fromline=1');
          return;
        }
      }
      var extTriedNew = false;
      try {
        extTriedNew = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LINE_EXT_TRIED_KEY) === '1';
      } catch (e) {}
      if (!extTriedNew) {
        try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LINE_EXT_TRIED_KEY, '1'); } catch (e) {}
        var lmNew = null;
        try { if (hasLocalRealData()) lmNew = buildEncodedPayload(MAX_QUERY_LEN); } catch (e) {}
        var sepNew = cleanSearch ? '&' : '?';
        var queryNew = lmNew ? (sepNew + '_lm=' + lmNew + '&openExternalBrowser=1') : (sepNew + 'openExternalBrowser=1');
        window.location.href = NEW_ORIGIN + window.location.pathname + cleanSearch + queryNew + (window.location.hash || '');
        return;
      }
    }
  }

  // 3) 通常ブラウザ着地時: openExternalBrowser と _lm を URL から綺麗に消去
  var effectiveSearch = cleanSearch;
  if (!isLineInApp && (curSearch.indexOf('openExternalBrowser=') !== -1 || curSearch.indexOf('_lm=') !== -1)) {
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch + (window.location.hash || ''));
    } catch (e) {}
  }

  // 4) 旧ドメインからの送信（通常ブラウザ、または外部起動不可時のフォールバック）
  if (isLegacyHost) {
    var targetBase = NEW_ORIGIN + window.location.pathname + effectiveSearch;
    var encoded = null;
    try { encoded = buildEncodedPayload(MAX_HASH_LEN); } catch (e) {}
    if (encoded) {
      window.location.replace(targetBase + HASH_PREFIX + encoded);
      return;
    }
    window.location.replace(targetBase + (isBot ? '' : NO_LEGACY_HASH));
    return;
  }

  // 5) 新ドメインでの #nolegacy=1 / #migrate=... 受信
  var hash = window.location.hash || '';
  if (hash === NO_LEGACY_HASH) {
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch);
    } catch (e) {}
    try {
      localStorage.removeItem(LINE_IMPORTED_ONLY_FLAG);
      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    } catch (e) {}
    return;
  }

  if (hash.indexOf(HASH_PREFIX) === 0) {
    var rawHash = hash.slice(HASH_PREFIX.length);
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch);
    } catch (e) {}
    try { applyIncomingData(rawHash, 'browser'); } catch (e) {}
    return;
  }

  // 6) 新ドメインへの通常ブラウザ直接アクセス時の初回自動回収（1回だけ・Standalone PWAは対象外）
  if (isNewHost && !isInApp && !isBot && !isStandalone) {
    try {
      var alreadyDone = localStorage.getItem(MIGRATED_FLAG) === '1';
      var sessionDone = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_CHECKED_KEY) === '1';
      if (!alreadyDone && !sessionDone && typeof sessionStorage !== 'undefined') {
        localStorage.setItem('__lm_probe', '1');
        localStorage.removeItem('__lm_probe');
        sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
        if (sessionStorage.getItem(SESSION_CHECKED_KEY) === '1') {
          window.location.replace(
            'https://' + LEGACY_HOST + window.location.pathname + effectiveSearch + CHECK_LEGACY_HASH
          );
        }
      }
    } catch (e) {}
  }
})();
`;
