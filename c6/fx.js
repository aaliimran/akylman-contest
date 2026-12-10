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
      var spacing = 38;
      var nodes = [], edges = [], pulses = [];

      function build() {
        c.width = buffer.width = innerWidth;
        c.height = buffer.height = innerHeight;
        nodes = []; edges = [];
        var cols = Math.ceil(c.width / spacing) + 2, rows = Math.ceil(c.height / spacing) + 2;
        var grid = [];
        for (var y = 0; y < rows; y++) {
          grid[y] = [];
          for (var x = 0; x < cols; x++) {
            grid[y][x] = nodes.length;
            nodes.push({
              x: x * spacing + (Math.random() - 0.5) * spacing * 0.4,
              y: y * spacing + (Math.random() - 0.5) * spacing * 0.4
            });
          }
        }
        for (var y2 = 0; y2 < rows; y2++) {
          for (var x2 = 0; x2 < cols; x2++) {
            if (x2 < cols - 1 && Math.random() > 0.2) edges.push([grid[y2][x2], grid[y2][x2 + 1]]);
            if (y2 < rows - 1 && Math.random() > 0.2) edges.push([grid[y2][x2], grid[y2 + 1][x2]]);
          }
        }
        drawStatic();
      }
      function drawStatic() {
        bctx.clearRect(0, 0, buffer.width, buffer.height);
        bctx.strokeStyle = "rgba(170,195,140,0.1)";
        bctx.lineWidth = 1;
        edges.forEach(function (e) {
          var a = nodes[e[0]], b = nodes[e[1]];
          bctx.beginPath(); bctx.moveTo(a.x, a.y); bctx.lineTo(b.x, b.y); bctx.stroke();
        });
      }
      function spawnPulse() {
        if (!edges.length) return;
        var e = edges[(Math.random() * edges.length) | 0];
        pulses.push({ a: nodes[e[0]], b: nodes[e[1]], t: 0, speed: 0.01 + Math.random() * 0.012 });
        if (pulses.length > 16) pulses.shift();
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
            var grad = ctx.createRadialGradient(x, y, 0, x, y, 9);
            grad.addColorStop(0, "rgba(199,217,107,.95)");
            grad.addColorStop(1, "rgba(199,217,107,0)");
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
          });
          pulses = pulses.filter(function (p) { return p.t < 1; });
          if (Math.random() < 0.05) spawnPulse();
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
