// 旧本番ドメインから新本番ドメインへ、クライアント側の localStorage データを
// URL フラグメント（#migrate=...、サーバーログに送信されない）経由で自動引き継ぎする同期スクリプト。

export const LEGACY_HOST = 'chousei-app-ten.vercel.app';
export const NEW_ORIGIN = 'https://www.saikyochousei.app';

export const DOMAIN_MIGRATION_SCRIPT = `
(function () {
  var LEGACY_HOST = '${LEGACY_HOST}';
  var NEW_ORIGIN = '${NEW_ORIGIN}';
  var NEW_HOST = 'www.saikyochousei.app';
  var HASH_PREFIX = '#migrate=';
  var CHECK_LEGACY_HASH = '#checklegacy=1';
  var NO_LEGACY_HASH = '#nolegacy=1';
  var MIGRATED_FLAG = 'migratedFromLegacy';
  var SESSION_CHECKED_KEY = 'legacyCheckedOnce';
  var DATA_KEYS = [
    'deviceGuestId',
    'hostEventHistory',
    'weeklyRoutine',
    'routineDetailedMode',
    'lastGuestName'
  ];
  var MAX_ENCODED_LEN = 32000;
  var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
  var isInApp = /Line|Instagram|FBAV|Discord|Twitter/i.test(ua);
  var isBot = /Googlebot|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|facebookexternalhit|Twitterbot|Linespider|bot|crawler|spider/i.test(ua);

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

  // 1) 送信側: 旧本番ドメインで開かれたら localStorage を回収して新ドメインへ即転送
  //    ただし LINE 等のアプリ内ブラウザは外部ブラウザ起動時に旧ドメインのデータを拾えるよう転送せず留める
  if (window.location.hostname === LEGACY_HOST) {
    if (isInApp) return;
    var isLegacyCheck = (window.location.hash || '') === CHECK_LEGACY_HASH;
    var targetBase = NEW_ORIGIN + window.location.pathname + window.location.search;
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
    window.location.replace(targetBase + (isLegacyCheck ? NO_LEGACY_HASH : window.location.hash));
    return;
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

  // 2) 受信側: #nolegacy=1 で戻ってきた場合は URL を掃除して移行確認済みにする
  var hash = window.location.hash || '';
  if (hash === NO_LEGACY_HASH) {
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) {}
    try {
      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    } catch (e) {}
    return;
  }

  // 3) 受信側: #migrate=... が付いていれば React 初期化前に localStorage へ復元してURLを掃除
  if (hash.indexOf(HASH_PREFIX) === 0) {
    var raw = hash.slice(HASH_PREFIX.length);
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) {}
    try {
      var data = JSON.parse(decodeBase64Url(raw));
      if (!data || typeof data !== 'object') return;
      var alreadyMigrated = localStorage.getItem(MIGRATED_FLAG) === '1';
      var hasRealDataOnNew = hasLocalRealData();
      var shouldOverwrite = !hasRealDataOnNew;

      if ((shouldOverwrite || !alreadyMigrated) && typeof data.deviceGuestId === 'string' && data.deviceGuestId.length > 0) {
        localStorage.setItem('deviceGuestId', data.deviceGuestId);
      }

      if (typeof data.weeklyRoutine === 'string' && data.weeklyRoutine.length > 0) {
        if (shouldOverwrite || !hasNonEmptyRoutine(localStorage.getItem('weeklyRoutine'))) {
          localStorage.setItem('weeklyRoutine', data.weeklyRoutine);
        }
      }

      if (data.routineDetailedMode === 'true' || data.routineDetailedMode === 'false') {
        if (shouldOverwrite || localStorage.getItem('routineDetailedMode') === null) {
          localStorage.setItem('routineDetailedMode', data.routineDetailedMode);
        }
      }

      if (typeof data.lastGuestName === 'string' && data.lastGuestName.length > 0) {
        var curName = localStorage.getItem('lastGuestName');
        if (shouldOverwrite || !curName || curName.trim().length === 0) {
          localStorage.setItem('lastGuestName', data.lastGuestName);
        }
      }

      if (typeof data.hostEventHistory === 'string' && data.hostEventHistory.length > 0) {
        try {
          var incoming = JSON.parse(data.hostEventHistory);
          if (Array.isArray(incoming)) {
            if (shouldOverwrite) {
              localStorage.setItem('hostEventHistory', JSON.stringify(incoming.slice(0, 5)));
            } else {
              var currentRaw = localStorage.getItem('hostEventHistory');
              var current = currentRaw ? JSON.parse(currentRaw) : [];
              if (!Array.isArray(current)) current = [];
              var seen = {};
              var merged = [];
              var baseList = alreadyMigrated ? current.concat(incoming) : incoming.concat(current);
              for (var j = 0; j < baseList.length; j++) {
                var item = baseList[j];
                if (item && typeof item.title === 'string' && !seen[item.title]) {
                  seen[item.title] = true;
                  merged.push(item);
                }
              }
              localStorage.setItem('hostEventHistory', JSON.stringify(merged.slice(0, 5)));
            }
          }
        } catch (e) {}
      }

      localStorage.setItem(MIGRATED_FLAG, '1');
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
    } catch (e) {}
    return;
  }

  // 4) 新ドメインに通常ブラウザで直接来た場合、未移行かつ実データなしなら1回だけ旧ドメインを自動回収
  if (window.location.hostname === NEW_HOST && !isInApp && !isBot) {
    try {
      var alreadyDone = localStorage.getItem(MIGRATED_FLAG) === '1';
      var sessionDone = typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_CHECKED_KEY) === '1';
      if (!alreadyDone && !sessionDone && !hasLocalRealData()) {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_CHECKED_KEY, '1');
        window.location.replace('https://' + LEGACY_HOST + window.location.pathname + window.location.search + CHECK_LEGACY_HASH);
      }
    } catch (e) {}
  }
})();
`;
