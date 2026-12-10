// Purely decorative hacker-aesthetic effects. Fully isolated from app.js —
// if anything here throws, the contest site itself keeps working.
(function () {
  "use strict";
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    function boot() {
      try {
        if (sessionStorage.getItem("ctf_booted")) return;
        sessionStorage.setItem("ctf_booted", "1");
      } catch (e) { /* storage blocked — just always boot */ }
      var el = document.createElement("div");
      el.id = "bootScreen";
      var pre = document.createElement("pre");
      pre.id = "bootLines";
      el.appendChild(pre);
      var hint = document.createElement("div");
      hint.className = "boot-hint";
      hint.textContent = "нажми, чтобы пропустить";
      el.appendChild(hint);
      document.body.appendChild(el);

      var lines = [
        "> подключение к akylman cyber range...",
        "> проверка защищённого канала... OK",
        "> загрузка базы заданий...",
        "> синхронизация табло...",
        "> готово"
      ];
      var i = 0, done = false;
      function finish() {
        if (done) return;
        done = true;
        el.classList.add("out");
        setTimeout(function () { el.remove(); }, 550);
      }
      el.addEventListener("click", finish);
      document.addEventListener("keydown", finish, { once: true });
      (function nextLine() {
        if (done) return;
        if (i >= lines.length) { setTimeout(finish, 400); return; }
        pre.textContent += lines[i] + "\n";
        i++;
        setTimeout(nextLine, 160 + Math.random() * 140);
      })();
      setTimeout(finish, 3500);
    }

    function typewriter() {
      var sub = document.getElementById("heroSub");
      if (!sub) return;
      var text = sub.textContent;
      sub.textContent = "";
      sub.classList.add("tw");
      var i = 0;
      (function tick() {
        sub.textContent = text.slice(0, i);
        i++;
        if (i <= text.length) setTimeout(tick, 12);
        else sub.classList.remove("tw");
      })();
    }

    function circuitBg() {
      var c = document.createElement("canvas");
      c.id = "cityMap";
      document.body.insertBefore(c, document.body.firstChild);
      var ctx = c.getContext("2d");
      if (!ctx) return;
      var buffer = document.createElement("canvas");
      var bctx = buffer.getContext("2d");
      var traces = [], chips = [], pulses = [];
      var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      function chamfer(waypoints, corner) {
        var out = [waypoints[0]];
        for (var i = 1; i < waypoints.length - 1; i++) {
          var prev = waypoints[i - 1], cur = waypoints[i], next = waypoints[i + 1];
          var d1x = cur.x - prev.x, d1y = cur.y - prev.y, len1 = Math.hypot(d1x, d1y) || 1;
          var d2x = next.x - cur.x, d2y = next.y - cur.y, len2 = Math.hypot(d2x, d2y) || 1;
          var cc = Math.min(corner, len1 * 0.4, len2 * 0.4);
          out.push({ x: cur.x - d1x / len1 * cc, y: cur.y - d1y / len1 * cc, via: true });
          out.push({ x: cur.x + d2x / len2 * cc, y: cur.y + d2y / len2 * cc });
        }
        out.push(waypoints[waypoints.length - 1]);
        return out;
      }

      function genTrace(w, h) {
        var edge = (Math.random() * 4) | 0;
        var x = edge === 0 ? 0 : edge === 1 ? w : Math.random() * w;
        var y = edge === 2 ? 0 : edge === 3 ? h : Math.random() * h;
        var dirIdx = edge === 0 ? 0 : edge === 1 ? 1 : edge === 2 ? 2 : 3;
        var waypoints = [{ x: x, y: y }];
        var turns = 3 + ((Math.random() * 5) | 0);
        for (var i = 0; i < turns; i++) {
          var len = 36 + Math.random() * 90;
          x += DIRS[dirIdx][0] * len; y += DIRS[dirIdx][1] * len;
          waypoints.push({ x: x, y: y });
          var perp = dirIdx < 2 ? [2, 3] : [0, 1];
          dirIdx = perp[(Math.random() * 2) | 0];
        }
        return waypoints;
      }

      function genChip(w, h) {
        var cw = 46 + Math.random() * 50, ch = 28 + Math.random() * 30;
        var x = 60 + Math.random() * (w - 120), y = 60 + Math.random() * (h - 120);
        return { x: x, y: y, w: cw, h: ch };
      }

      function build() {
        c.width = buffer.width = innerWidth;
        c.height = buffer.height = innerHeight;
        var w = c.width, h = c.height;
        traces = []; chips = [];
        var count = Math.max(7, Math.round(w / 150));
        var reddish = ["#E0384A"];
        for (var i = 0; i < count; i++) {
          var wp = genTrace(w, h);
          var pts = chamfer(wp, 10 + Math.random() * 8);
          var accent = Math.random() < 0.16;
          traces.push({ pts: pts, width: accent ? 1.6 : 1.1, alpha: accent ? 0.26 : 0.15, color: accent ? "224,56,74" : "190,212,150" });
        }
        var chipCount = Math.max(2, Math.round(w / 420));
        for (var j = 0; j < chipCount; j++) chips.push(genChip(w, h));
        drawStatic(w, h);
        buildPulseEdges();
      }

      function drawStatic(w, h) {
        bctx.clearRect(0, 0, w, h);
        traces.forEach(function (seg) {
          bctx.strokeStyle = "rgba(" + seg.color + "," + seg.alpha + ")";
          bctx.lineWidth = seg.width;
          bctx.lineJoin = "miter"; bctx.lineCap = "round";
          bctx.beginPath();
          seg.pts.forEach(function (p, i) { i === 0 ? bctx.moveTo(p.x, p.y) : bctx.lineTo(p.x, p.y); });
          bctx.stroke();
          bctx.fillStyle = "rgba(" + seg.color + ",.5)";
          seg.pts.forEach(function (p) {
            if (!p.via) return;
            bctx.beginPath(); bctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2); bctx.fill();
          });
        });
        chips.forEach(function (ch) {
          bctx.strokeStyle = "rgba(190,212,150,.16)";
          bctx.lineWidth = 1;
          var r = 5;
          bctx.beginPath();
          bctx.roundRect ? bctx.roundRect(ch.x, ch.y, ch.w, ch.h, r) : bctx.rect(ch.x, ch.y, ch.w, ch.h);
          bctx.stroke();
          var pins = 3;
          for (var i = 0; i < pins; i++) {
            var py = ch.y + ch.h * (i + 1) / (pins + 1);
            bctx.beginPath(); bctx.moveTo(ch.x - 9, py); bctx.lineTo(ch.x, py); bctx.stroke();
            bctx.beginPath(); bctx.moveTo(ch.x + ch.w, py); bctx.lineTo(ch.x + ch.w + 9, py); bctx.stroke();
          }
        });
        var vg = bctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.35, Math.max(w, h) * 0.9);
        vg.addColorStop(0, "rgba(0,0,0,1)");
        vg.addColorStop(1, "rgba(0,0,0,.5)");
        bctx.globalCompositeOperation = "destination-in";
        bctx.fillStyle = vg;
        bctx.fillRect(0, 0, w, h);
        bctx.globalCompositeOperation = "source-over";
      }

      var pulseEdges = [];
      function buildPulseEdges() {
        pulseEdges = [];
        traces.forEach(function (seg) {
          for (var i = 0; i < seg.pts.length - 1; i++) pulseEdges.push([seg.pts[i], seg.pts[i + 1], seg.color]);
        });
      }
      function spawnPulse() {
        if (!pulseEdges.length) return;
        var e = pulseEdges[(Math.random() * pulseEdges.length) | 0];
        pulses.push({ a: e[0], b: e[1], t: 0, color: e[2], speed: 0.02 + Math.random() * 0.02 });
        if (pulses.length > 20) pulses.shift();
      }
      var hidden = document.hidden;
      document.addEventListener("visibilitychange", function () { hidden = document.hidden; });
      function frame() {
        if (!hidden) {
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.drawImage(buffer, 0, 0);
          pulses.forEach(function (p) {
            p.t += p.speed;
            var x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
            var grad = ctx.createRadialGradient(x, y, 0, x, y, 7);
            grad.addColorStop(0, "rgba(" + p.color + ",.95)");
            grad.addColorStop(1, "rgba(" + p.color + ",0)");
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
          });
          pulses = pulses.filter(function (p) { return p.t < 1; });
          if (Math.random() < 0.09) spawnPulse();
        }
        requestAnimationFrame(frame);
      }
      build();
      addEventListener("resize", build);
      requestAnimationFrame(frame);
    }

    function stamp(text, kind) {
      try {
        var el = document.createElement("div");
        el.className = "fx-stamp " + (kind === "bad" ? "fx-bad" : "fx-ok");
        el.textContent = text;
        el.style.setProperty("--rot", (Math.random() * 16 - 8) + "deg");
        document.body.appendChild(el);
        setTimeout(function () { el.remove(); }, 1250);
      } catch (e) { /* ignore */ }
    }
    function shake() {
      try {
        document.body.classList.add("fx-shake");
        setTimeout(function () { document.body.classList.remove("fx-shake"); }, 400);
      } catch (e) { /* ignore */ }
    }
    window.ctfFx = {
      boom: function () { stamp("BOOM", "ok"); shake(); },
      fail: function () { stamp(["МИМО", "НЕ ТО", "ПРОМАХ"][(Math.random() * 3) | 0], "bad"); }
    };

    boot();
    circuitBg();
    setTimeout(typewriter, 950);
  } catch (e) { /* decorative only — never let this break the contest */ }
})();
