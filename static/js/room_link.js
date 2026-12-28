/* One seat and one wire. No send queue: an old move must never land in a
   later turn. A valid first state is the barrier between two connections. */
window.RoomLink = (function () {
  const terminal = new Set([4000, 4001, 4002, 4003, 4004]);
  const heartbeat = 14000,
    waitForPong = 8200,
    waitForState = 9500;
  const tag = () =>
    [...crypto.getRandomValues(new Uint8Array(12))].map((n) => n.toString(16).padStart(2, '0')).join('');

  function create({ seat, reload, onMessage, onLatency, onStatus, onEnd, checkSeat, superseded }) {
    let stopped = false,
      socket = null,
      ready = false,
      attached = reload;
    let misses = 0,
      generation = 0,
      sent = null;
    let retryTimer, pingLoop, echoDeadline, openingDeadline, slowStart;
    let offline = navigator.onLine === false;
    const attachedNow = () => ready && socket?.readyState === 1 && !stopped && !offline;
    function reset() {
      ++generation;
      clearTimeout(retryTimer);
      clearInterval(pingLoop);
      clearTimeout(echoDeadline);
      clearTimeout(openingDeadline);
      clearTimeout(slowStart);
      sent = null;
      ready = false;
      const old = socket;
      socket = null;
      if (old) {
        old.onclose = old.onopen = old.onmessage = old.onerror = null;
        if (old.readyState < 2) old.close();
      }
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      reset();
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('offline', wentOffline);
      window.removeEventListener('online', backOnline);
      window.removeEventListener('pageshow', pageshow);
      window.removeEventListener('storage', otherTab);
    }
    function end(code) {
      if (stopped) return;
      stop();
      onEnd(code);
    }
    function otherTab() {
      if (!stopped && superseded()) end(4001);
    }
    // Losing the underlying network must release held keys server-side.
    function wentOffline() {
      if (stopped) return;
      offline = true;
      reset();
      misses = Math.max(1, misses);
      onStatus('网络已断开，联网后自动恢复', true);
    }
    function backOnline() {
      offline = false;
      wake();
    }
    function pageshow(e) {
      if (e.persisted) wake();
    }
    function visible() {
      if (stopped) return;
      if (!document.hidden) return wake();
      clearTimeout(echoDeadline);
      sent = null;
      clearTimeout(retryTimer);
    }
    function wake() {
      if (stopped || document.hidden) return;
      if (superseded()) return end(4001);
      if (navigator.onLine === false) return wentOffline();
      offline = false;
      if (attachedNow()) return probe(true);
      if (!socket || socket.readyState > 1) open();
    }
    function retry() {
      if (stopped || attachedNow()) return;
      if (navigator.onLine === false) return wentOffline();
      offline = false;
      misses = Math.max(1, misses);
      open();
    }
    function fail(message) {
      if (stopped) return;
      reset();
      if (offline || navigator.onLine === false) return wentOffline();
      const turn = generation;
      misses++;
      onStatus(message, true);
      if (document.hidden) return;
      // Some proxies suppress the close code. Check an existing seat only.
      // This probe never claims a new seat or delays a working reconnect.
      if (misses % 4 === 2) {
        checkSeat().catch((error) => {
          if (stopped || turn !== generation || ready) return;
          if (error.status === 403 || error.status === 404) end(error.status === 403 ? 4003 : 4004);
        });
      }
      retryTimer = setTimeout(
        () => {
          if (!stopped && generation === turn && !document.hidden) open();
        },
        Math.min(8000, 680 * 2 ** Math.min(misses - 1, 4)),
      );
    }
    function write(ws, object) {
      try {
        ws.send(JSON.stringify(object));
        return true;
      } catch {
        if (ws === socket) fail('连接中断，正在重连…');
        return false;
      }
    }
    function send(object) {
      return attachedNow() && write(socket, object);
    }
    function probe(waking = false) {
      if (document.hidden || !attachedNow() || sent !== null) return;
      const current = socket;
      sent = performance.now();
      if (!write(current, { type: 'ping' })) return;
      echoDeadline = setTimeout(
        () => {
          if (current !== socket || stopped || document.hidden || sent === null) return;
          fail('连接没有响应，正在恢复…');
        },
        waking ? 4800 : waitForPong,
      );
    }
    function open() {
      if (stopped) return;
      if (superseded()) return end(4001);
      reset();
      if (offline || navigator.onLine === false) return wentOffline();
      if (misses) onStatus('正在恢复原来的座位…', false);
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
      let current;
      try {
        current = socket = new WebSocket(
          scheme + '//' + location.host + '/ws/' + encodeURIComponent(seat.code),
        );
      } catch {
        fail('暂时连不上房间，正在重试…');
        return;
      }
      openingDeadline = setTimeout(() => {
        if (current === socket && !ready) fail('连接超时，正在重连…');
      }, waitForState);
      slowStart = setTimeout(() => {
        if (current === socket && !ready) onStatus('连接较慢，仍在等待房间…', true);
      }, 2200);
      current.onopen = () => {
        if (current !== socket) return;
        if (superseded()) return end(4001);
        write(current, {
          type: 'hello',
          pid: seat.pid,
          token: seat.token,
          tag: seat.tag,
          resume: attached,
        });
      };
      current.onmessage = (event) => {
        if (current !== socket || stopped) return;
        let item;
        try {
          item = JSON.parse(event.data);
        } catch {
          return;
        }
        if (!item || typeof item !== 'object') return;
        if (item.type === 'pong') {
          if (sent === null) return;
          clearTimeout(echoDeadline);
          const delta = performance.now() - sent;
          sent = null;
          if (delta >= 0) onLatency(delta, item.server_ms);
          return;
        }
        const first = !ready;
        const restored = first && (attached || misses > 0);
        if (item.type === 'state') {
          if (item.state?.you !== seat.pid || item.state?.code !== seat.code || !item.state.game) return;
        } else if (!ready) return;
        if (first) {
          clearTimeout(openingDeadline);
          clearTimeout(slowStart);
          ready = attached = true;
          misses = 0;
          onStatus('', false);
          pingLoop = setInterval(probe, heartbeat);
          probe();
        }
        onMessage(item, restored, first);
      };
      current.onclose = (event) => {
        if (current !== socket || stopped) return;
        if (terminal.has(event.code)) return end(event.code);
        fail('连接中断，正在重连…');
      };
    }

    document.addEventListener('visibilitychange', visible);
    window.addEventListener('offline', wentOffline);
    window.addEventListener('online', backOnline);
    window.addEventListener('pageshow', pageshow);
    window.addEventListener('storage', otherTab);
    return {
      start: open,
      stop,
      send,
      retry,
      refresh: () => {
        if (stopped) return;
        misses = Math.max(1, misses);
        open();
      },
      connected: attachedNow,
    };
  }
  return { create, tag };
})();
