// 旧本番ドメインから新本番ドメインへ、クライアント側の localStorage データを
// URL フラグメント（#migrate=...、サーバーログに送信されない）経由で自動引き継ぎし、
// LINE アプリ内ブラウザでは旧・新どちらでも開いた瞬間にデフォルトブラウザへ飛ばす同期スクリプト。

export const LEGACY_HOST = 'chousei-app-ten.vercel.app';
export const NEW_ORIGIN = 'https://www.saikyochousei.app';

export const DOMAIN_MIGRATION_SCRIPT = `
(function () {
  var LEGACY_HOST = '${LEGACY_HOST}';
  var NEW_ORIGIN = '${NEW_ORIGIN}';
  var HASH_PREFIX = '#migrate=';
  var CHECK_LEGACY_HASH = '#checklegacy=1';
  var NO_LEGACY_HASH = '#nolegacy=1';
  var MIGRATED_FLAG = 'migratedFromLegacy';
  var TEMP_GUEST_MERGE_KEY = 'legacyTempGuestIdToMerge';
  var SESSION_CHECKED_KEY = 'legacyCheckedOnce';
  var LINE_EXT_TRIED_KEY = 'lineExternalTried';
  var DATA_KEYS = [
    'deviceGuestId',
    'hostEventHistory',
    'weeklyRoutine',
    'routineDetailedMode',
    'lastGuestName'
  ];
  var MAX_ENCODED_LEN = 32000;

  var host = window.location.hostname;
  var isLegacyHost = host === LEGACY_HOST;
  var isNewHost = host === 'www.saikyochousei.app' || host === 'saikyochousei.app';
  if (!isLegacyHost && !isNewHost) return;

  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
  var isLineInApp = /Line\\//i.test(ua);
  var isInApp = /Line\\/|Instagram|FBAV|FBAN|Discord|Twitter/i.test(ua);
  var isBot = /Googlebot|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|facebookexternalhit|Twitterbot|Linespider|Slackbot|Discordbot|bot|crawler|spider/i.test(ua);

  function stripOpenExternalParam(search) {
    if (!search || search.indexOf('openExternalBrowser=') === -1) return search || '';
    var stripped = search
      .replace(/^\\?/, '')
      .split('&')
      .filter(function (part) { return part && part.indexOf('openExternalBrowser=') !== 0; })
      .join('&');
    return stripped ? '?' + stripped : '';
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

  function buildPayload(keys) {
    var payload = {};
    var hasAny = false;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = localStorage.getItem(k);
      if (v !== null && v !== '') {
        payload[k] = v;
        hasAny = true;
      }
    }
    return hasAny ? payload : null;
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

  // ステップ0: LINE アプリ内ブラウザなら旧・新どちらも開いた瞬間にデフォルトブラウザを自動起動
  var curSearch = window.location.search || '';
  if ((isLegacyHost || isNewHost) && isLineInApp && !isBot) {
    if (curSearch.indexOf('openExternalBrowser=1') === -1) {
      var extTried = false;
      try {
        extTried = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(LINE_EXT_TRIED_KEY) === '1';
      } catch (e) {}
      if (!extTried) {
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(LINE_EXT_TRIED_KEY, '1');
        } catch (e) {}
        var sep = curSearch ? '&' : '?';
        var fullUrl =
          window.location.origin +
          window.location.pathname +
          curSearch +
          sep +
          'openExternalBrowser=1' +
          (window.location.hash || '');
        window.location.href = fullUrl;
        return;
      }
    }
  }

  // 通常ブラウザ着地時: openExternalBrowser パラメータだけ URL から綺麗に消去
  var effectiveSearch = stripOpenExternalParam(curSearch);
  if (!isLineInApp && curSearch.indexOf('openExternalBrowser=') !== -1) {
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch + (window.location.hash || ''));
    } catch (e) {}
  }

  // ステップ1: 旧ドメインからのデータ送信（localStorage を回収して新ドメインへ即転送）
  if (isLegacyHost) {
    var targetBase = NEW_ORIGIN + window.location.pathname + effectiveSearch;
    try {
      var payload = buildPayload(DATA_KEYS);
      if (payload) {
        var encoded = encodeBase64Url(JSON.stringify(payload));
        if (encoded.length > MAX_ENCODED_LEN) {
          delete payload.hostEventHistory;
          encoded = encodeBase64Url(JSON.stringify(payload));
        }
        if (encoded.length > MAX_ENCODED_LEN) {
          delete payload.weeklyRoutine;
          encoded = encodeBase64Url(JSON.stringify(payload));
        }
        if (encoded.length <= MAX_ENCODED_LEN) {
          window.location.replace(targetBase + HASH_PREFIX + encoded);
          return;
        }
      }
    } catch (e) {}
    window.location.replace(targetBase + (isBot ? '' : NO_LEGACY_HASH));
    return;
  }

  // ステップ2: 新ドメインでの #nolegacy=1 受信（URL掃除＆確認済み記録）
  var hash = window.location.hash || '';
  if (hash === NO_LEGACY_HASH) {
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch);
    } catch (e) {}
    try {
      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    } catch (e) {}
    return;
  }

  // ステップ3: 新ドメインでの #migrate=... 受信（React 初期化前にデータ保護＆復元）
  if (hash.indexOf(HASH_PREFIX) === 0) {
    var raw = hash.slice(HASH_PREFIX.length);
    try {
      window.history.replaceState(null, '', window.location.pathname + effectiveSearch);
    } catch (e) {}
    try {
      var data = JSON.parse(decodeBase64Url(raw));
      if (!data || typeof data !== 'object') return;
      var alreadyMigrated = localStorage.getItem(MIGRATED_FLAG) === '1';
      var hasRealDataOnNew = hasLocalRealData();
      var shouldOverwrite = !hasRealDataOnNew;
      var hadNewRoutine = hasNonEmptyRoutine(localStorage.getItem('weeklyRoutine'));

      if ((shouldOverwrite || !alreadyMigrated) && typeof data.deviceGuestId === 'string' && data.deviceGuestId.length > 0) {
        var prevId = localStorage.getItem('deviceGuestId');
        if (prevId && prevId !== data.deviceGuestId) {
          localStorage.setItem(TEMP_GUEST_MERGE_KEY, prevId);
        }
        localStorage.setItem('deviceGuestId', data.deviceGuestId);
      }

      if (typeof data.weeklyRoutine === 'string' && hasNonEmptyRoutine(data.weeklyRoutine)) {
        if (shouldOverwrite || !hadNewRoutine) {
          localStorage.setItem('weeklyRoutine', data.weeklyRoutine);
        }
      }

      if (data.routineDetailedMode === 'true' || data.routineDetailedMode === 'false') {
        if (
          shouldOverwrite ||
          localStorage.getItem('routineDetailedMode') === null ||
          (data.routineDetailedMode === 'true' && !hadNewRoutine)
        ) {
          localStorage.setItem('routineDetailedMode', data.routineDetailedMode);
        }
      }

      if (typeof data.lastGuestName === 'string' && data.lastGuestName.trim().length > 0) {
        var curName = localStorage.getItem('lastGuestName');
        if (shouldOverwrite || !curName || curName.trim().length === 0) {
          localStorage.setItem('lastGuestName', data.lastGuestName);
        }
      }

      if (typeof data.hostEventHistory === 'string' && data.hostEventHistory.length > 0) {
        try {
          var incoming = JSON.parse(data.hostEventHistory);
          if (Array.isArray(incoming)) {
            var currentRaw = localStorage.getItem('hostEventHistory');
            var current = currentRaw ? JSON.parse(currentRaw) : [];
            if (!Array.isArray(current)) current = [];
            var seen = {};
            var merged = [];
            var baseList = (!shouldOverwrite && alreadyMigrated)
              ? current.concat(incoming)
              : incoming.concat(current);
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

      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    } catch (e) {}
    return;
  }

  // ステップ4: 新ドメインへの通常ブラウザ直接アクセス時の初回自動回収（1回だけ）
  if (isNewHost && !isInApp && !isBot) {
    try {
      var alreadyDone = localStorage.getItem(MIGRATED_FLAG) === '1';
      var sessionDone = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_CHECKED_KEY) === '1';
      if (!alreadyDone && !sessionDone && typeof sessionStorage !== 'undefined') {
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
