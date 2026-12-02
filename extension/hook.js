// hook.js - runs INSIDE the page (world: "MAIN") at document_start, before the site's own scripts.
// It wraps a few browser APIs so we can see when a site touches sensitive things.
// It only reports THAT something happened (and a key/cookie NAME) - never values.
// Events are handed to content.js through window.postMessage.
(function () {
  'use strict';
  if (window.__cmapHook) return;
  try { Object.defineProperty(window, '__cmapHook', { value: true }); } catch (e) { return; }

  const CHANNEL = '__CMAP_EVENT__';
  const sent = {};                       // per-API counter so a noisy page cannot flood us
  const LIMIT = 25;

  function emit(api, detail) {
    try {
      sent[api] = (sent[api] || 0) + 1;
      if (sent[api] > LIMIT) return;
      window.postMessage({ source: CHANNEL, api: api, detail: detail || {}, t: Date.now() }, '*');
    } catch (e) { /* never break the page */ }
  }

  function wrap(proto, name, api, describe) {
    try {
      if (!proto || typeof proto[name] !== 'function') return;
      const original = proto[name];
      proto[name] = function () {
        let detail = {};
        try { detail = describe ? describe(this, arguments) : {}; } catch (e) { /* ignore */ }
        emit(api, detail);
        return original.apply(this, arguments);
      };
    } catch (e) { /* ignore */ }
  }

  // Location, camera / microphone, screen capture, clipboard, notifications
  if (window.Geolocation) {
    wrap(Geolocation.prototype, 'getCurrentPosition', 'geolocation');
    wrap(Geolocation.prototype, 'watchPosition', 'geolocation');
  }
  if (window.MediaDevices) {
    wrap(MediaDevices.prototype, 'getUserMedia', 'media', (t, a) => ({
      audio: !!(a[0] && a[0].audio), video: !!(a[0] && a[0].video)
    }));
    wrap(MediaDevices.prototype, 'getDisplayMedia', 'screen');
  }
  if (window.Clipboard) wrap(Clipboard.prototype, 'readText', 'clipboard');
  if (window.Notification && typeof Notification.requestPermission === 'function') {
    const orig = Notification.requestPermission;
    Notification.requestPermission = function () { emit('notification'); return orig.apply(this, arguments); };
  }

  // Canvas read-back is the classic way to fingerprint a device.
  const canvasSize = (c) => ({ w: (c && c.width) || 0, h: (c && c.height) || 0 });
  if (window.HTMLCanvasElement) {
    wrap(HTMLCanvasElement.prototype, 'toDataURL', 'canvas', canvasSize);
    wrap(HTMLCanvasElement.prototype, 'toBlob', 'canvas', canvasSize);
  }
  if (window.CanvasRenderingContext2D) {
    wrap(CanvasRenderingContext2D.prototype, 'getImageData', 'canvas', (ctx) => canvasSize(ctx.canvas));
  }

  // Cookies written from JavaScript: report the NAME only.
  try {
    const desc = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
    if (desc && desc.configurable && desc.set && desc.get) {
      Object.defineProperty(Document.prototype, 'cookie', {
        configurable: true,
        enumerable: desc.enumerable,
        get: function () { return desc.get.call(this); },
        set: function (v) {
          try { emit('js-cookie', { name: String(v).split('=')[0].trim().slice(0, 80) }); } catch (e) { /* ignore */ }
          return desc.set.call(this, v);
        }
      });
    }
  } catch (e) { /* ignore */ }

  // localStorage / sessionStorage writes: report the KEY only.
  if (window.Storage) {
    wrap(Storage.prototype, 'setItem', 'storage', (store, a) => {
      let area = 'session';
      try { if (store === window.localStorage) area = 'local'; } catch (e) { /* ignore */ }
      return { area: area, key: String(a[0]).slice(0, 80) };
    });
  }
})();
