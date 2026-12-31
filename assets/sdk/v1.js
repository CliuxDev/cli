/*! Cliux plugin SDK v1. Runs inside a plugin frame and talks only to the page that framed it. */
(function () {
  'use strict';
  if (window.cliux) return;
  var PROTOCOL = 1;
  var TIMEOUT_MS = 15000;
  // ws-hs since 2026-12-09; a page published before writes the old name (bridge/protocol.ts).
  var match = /(?:^#|&)(?:ws|cliux)-hs=([A-Za-z0-9_-]{16,64})(?:&|$)/.exec(window.location.hash);
  var hs = match ? match[1] : null;
  var port = null;
  var seq = 0;
  var pending = {};
  var settingsListeners = [];

  function onPortMessage(event) {
    var m = event.data;
    if (!m || typeof m !== 'object' || m.cliux !== PROTOCOL || m.hs !== hs) return;
    if (m.type === 'response' && typeof m.id === 'string' && Object.prototype.hasOwnProperty.call(pending, m.id)) {
      var p = pending[m.id];
      delete pending[m.id];
      clearTimeout(p.timer);
      if (m.ok === true) { p.resolve(m.result); return; }
      var e = m.error || {};
      var err = new Error(typeof e.message === 'string' ? e.message : 'The request failed.');
      err.code = typeof e.code === 'string' ? e.code : 'failed';
      p.reject(err);
    } else if (m.type === 'event' && m.event === 'settings.changed') {
      settingsListeners.slice().forEach(function (fn) {
        try { fn(m.data); } catch (error) { setTimeout(function () { throw error; }); }
      });
    }
  }

  if (hs) {
    var channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = onPortMessage;
    window.parent.postMessage({ cliux: PROTOCOL, type: 'ready', hs: hs }, '*', [channel.port2]);
    window.addEventListener('pagehide', function () {
      try { port.postMessage({ cliux: PROTOCOL, type: 'bye', hs: hs }); } catch (error) { /* already closed */ }
    });
  }

  function call(method, params) {
    return new Promise(function (resolve, reject) {
      if (!port) { reject(new Error('This page is not inside a Cliux plugin frame.')); return; }
      var id = 'r' + (++seq);
      var timer = setTimeout(function () {
        if (!Object.prototype.hasOwnProperty.call(pending, id)) return;
        delete pending[id];
        var err = new Error('Cliux did not answer ' + method + '.');
        err.code = 'timeout';
        reject(err);
      }, TIMEOUT_MS);
      pending[id] = { resolve: resolve, reject: reject, timer: timer };
      port.postMessage({ cliux: PROTOCOL, type: 'request', id: id, method: method, params: params === undefined ? null : params, hs: hs });
    });
  }

  function freeze(o) {
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') freeze(o[k]); });
    return Object.freeze(o);
  }

  var api = freeze({
    version: 1,
    /** True inside a frame the host handed a handshake to. */
    connected: !!port,
    context: { get: function () { return call('context.get'); } },
    settings: {
      get: function () { return call('settings.get'); },
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        settingsListeners.push(fn);
        return function () { settingsListeners = settingsListeners.filter(function (f) { return f !== fn; }); };
      }
    },
    ui: {
      resize: function (height) { return call('ui.resize', { height: height }); },
      fitContent: function () { return call('ui.resize', { height: Math.ceil(document.documentElement.scrollHeight) }); },
      /** Asks the page to offer this link; the page shows it and the person opens it there. */
      openLink: function (url) { return call('ui.openLink', { url: url }); }
    },
    storage: {
      get: function (key, scope) { return call('storage.get', { key: key, scope: scope }); },
      set: function (key, value, scope) { return call('storage.set', { key: key, value: value, scope: scope }); },
      delete: function (key, scope) { return call('storage.delete', { key: key, scope: scope }); },
      list: function (scope) { return call('storage.list', { scope: scope }); }
    },
    token: { get: function () { return call('token.get').then(function (r) { return r && r.token; }); } }
  });

  Object.defineProperty(window, 'cliux', { value: api, writable: false, configurable: false, enumerable: true });
})();
