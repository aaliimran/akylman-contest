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

    function cityMap() {
      var c = document.createElement("canvas");
      c.id = "cityMap";
      document.body.insertBefore(c, document.body.firstChild);
      var ctx = c.getContext("2d");
      if (!ctx) return;
      var buffer = document.createElement("canvas");
      var bctx = buffer.getContext("2d");
      var segments = [], pulses = [];

      function jitter(x, y, amt) { return { x: x + (Math.random() - 0.5) * amt, y: y + (Math.random() - 0.5) * amt }; }

      function grow(x, y, angle, len, depth, width, alpha, out) {
        var pts = [{ x: x, y: y }];
        var steps = 4 + ((Math.random() * 4) | 0);
        var stepLen = len / steps;
        for (var i = 0; i < steps; i++) {
          angle += (Math.random() - 0.5) * 0.5;
          var p = jitter(pts[pts.length - 1].x + Math.cos(angle) * stepLen, pts[pts.length - 1].y + Math.sin(angle) * stepLen, stepLen * 0.18);
          pts.push(p);
          if (depth > 0 && i > 0 && Math.random() < 0.3) {
            var branchAngle = angle + (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.9);
            grow(p.x, p.y, branchAngle, len * (0.45 + Math.random() * 0.25), depth - 1, Math.max(width * 0.62, 0.6), alpha * 0.75, out);
          }
        }
        out.push({ pts: pts, width: width, alpha: alpha });
      }

      function river(w, h, out) {
        var pts = [], n = 6, x0 = Math.random() * w, y0 = 0;
        var x = x0, y = y0, angle = Math.PI / 2 + (Math.random() - 0.5) * 0.6;
        pts.push({ x: x, y: y });
        for (var i = 0; i < n; i++) {
          angle += (Math.random() - 0.5) * 1.1;
          x += Math.cos(angle) * (h / n) * 1.3;
          y += Math.sin(angle) * (h / n) * 1.3 + h / n;
          pts.push({ x: x, y: y });
        }
        out.push({ pts: pts, width: 2.6, alpha: 0.22, river: true });
      }

      function build() {
        c.width = buffer.width = innerWidth;
        c.height = buffer.height = innerHeight;
        var w = c.width, h = c.height;
        segments = [];
        var trunkCount = Math.max(4, Math.round(w / 260));
        for (var i = 0; i < trunkCount; i++) {
          var edge = (Math.random() * 4) | 0;
          var sx = edge === 0 ? 0 : edge === 1 ? w : Math.random() * w;
          var sy = edge === 2 ? 0 : edge === 3 ? h : Math.random() * h;
          var toward = Math.atan2(h / 2 - sy + (Math.random() - 0.5) * h * 0.6, w / 2 - sx + (Math.random() - 0.5) * w * 0.6);
          grow(sx, sy, toward, Math.max(w, h) * (0.5 + Math.random() * 0.4), 3, 1.5, 0.14, segments);
        }
        river(w, h, segments);
        drawStatic(w, h);
        buildPulseEdges();
      }

      function drawStatic(w, h) {
        bctx.clearRect(0, 0, w, h);
        segments.forEach(function (seg) {
          bctx.strokeStyle = seg.river ? "rgba(159,179,232," + seg.alpha + ")" : "rgba(180,205,150," + seg.alpha + ")";
          bctx.lineWidth = seg.width;
          bctx.lineJoin = "round"; bctx.lineCap = "round";
          bctx.beginPath();
          seg.pts.forEach(function (p, i) { i === 0 ? bctx.moveTo(p.x, p.y) : bctx.lineTo(p.x, p.y); });
          bctx.stroke();
        });
        var vg = bctx.createRadialGradient(w * 0.55, h * 0.3, 0, w * 0.55, h * 0.3, Math.max(w, h) * 0.85);
        vg.addColorStop(0, "rgba(0,0,0,1)");
        vg.addColorStop(1, "rgba(0,0,0,.45)");
        bctx.globalCompositeOperation = "destination-in";
        bctx.fillStyle = vg;
        bctx.fillRect(0, 0, w, h);
        bctx.globalCompositeOperation = "source-over";
      }

      var pulseEdges = [];
      function buildPulseEdges() {
        pulseEdges = [];
        segments.forEach(function (seg) {
          for (var i = 0; i < seg.pts.length - 1; i++) pulseEdges.push([seg.pts[i], seg.pts[i + 1], seg.river]);
        });
      }
      function spawnPulse() {
        if (!pulseEdges.length) return;
        var e = pulseEdges[(Math.random() * pulseEdges.length) | 0];
        pulses.push({ a: e[0], b: e[1], t: 0, river: e[2], speed: 0.012 + Math.random() * 0.014 });
        if (pulses.length > 18) pulses.shift();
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
            var col = p.river ? "159,179,232" : "199,217,107";
            var grad = ctx.createRadialGradient(x, y, 0, x, y, 8);
            grad.addColorStop(0, "rgba(" + col + ",.95)");
            grad.addColorStop(1, "rgba(" + col + ",0)");
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
          });
          pulses = pulses.filter(function (p) { return p.t < 1; });
          if (Math.random() < 0.06) spawnPulse();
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
    cityMap();
    setTimeout(typewriter, 950);
  } catch (e) { /* decorative only — never let this break the contest */ }
})();
