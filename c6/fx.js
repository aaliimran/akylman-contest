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

    function rain() {
      var c = document.createElement("canvas");
      c.id = "matrixRain";
      document.body.insertBefore(c, document.body.firstChild);
      var ctx = c.getContext("2d");
      if (!ctx) return;
      var fontSize = 15, cols, drops;
      function resize() {
        c.width = innerWidth;
        c.height = innerHeight;
        cols = Math.max(1, Math.floor(c.width / fontSize));
        drops = new Array(cols).fill(0).map(function () { return Math.random() * -40; });
      }
      resize();
      addEventListener("resize", resize);
      var chars = "01アイウエオカキクケコサシスセソ";
      var hidden = document.hidden;
      document.addEventListener("visibilitychange", function () { hidden = document.hidden; });
      function draw() {
        if (!hidden) {
          ctx.fillStyle = "rgba(10,12,9,0.08)";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.font = fontSize + "px monospace";
          for (var x = 0; x < cols; x++) {
            var ch = chars[(Math.random() * chars.length) | 0];
            var y = drops[x] * fontSize;
            ctx.fillStyle = Math.random() < 0.04 ? "#ECEFE4" : "rgba(199,217,107,0.5)";
            ctx.fillText(ch, x * fontSize, y);
            if (y > c.height && Math.random() > 0.975) drops[x] = 0;
            drops[x]++;
          }
        }
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    }

    boot();
    rain();
    setTimeout(typewriter, 950);
  } catch (e) { /* decorative only — never let this break the contest */ }
})();
