(function () {
  "use strict";
  const API = window.CTF_API;
  const CONTEST = window.CTF_CONTEST || "c1";
  const CATS = [
    { name: "Разминка", cls: "--c-warm" }, { name: "Крипто", cls: "--c-crypto" }, { name: "Кодировки", cls: "--c-enc" },
    { name: "Linux", cls: "--c-linux" }, { name: "Forensics", cls: "--c-for" }, { name: "Web", cls: "--c-web" }
  ];
  const catColor = c => { const x = CATS.find(k => k.name === c); return x ? `var(${x.cls})` : "var(--snow)"; };
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  const MEKEY = "ctf_me_" + CONTEST, PINKEY = "ctf_pin_" + CONTEST;
  let S = null, offset = 0, TASKS = null, me = store.get(MEKEY, ""), pin = store.get(PINKEY, ""), openId = null, seenEvents = null, decrypting = false;

  // ---------- network ----------
  async function getState() {
    const r = await fetch(API + "?t=" + Date.now() + "&ct=" + CONTEST + (me ? "&name=" + encodeURIComponent(me) + "&pin=" + encodeURIComponent(pin) : ""), { cache: "no-store" });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j;
  }
  async function post(body) {
    const r = await fetch(API, { method: "POST", body: JSON.stringify(Object.assign({ c: CONTEST, pin }, body)) });
    return r.json();
  }

  async function decryptTasks(keyB64) {
    if (TASKS || decrypting) return;
    decrypting = true;
    try {
      const raw = Uint8Array.from(atob((await (await fetch("tasks.enc", { cache: "no-store" })).text()).trim()), c => c.charCodeAt(0));
      const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob(keyB64), c => c.charCodeAt(0)), "AES-GCM", false, ["decrypt"]);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, key, raw.slice(12));
      TASKS = JSON.parse(new TextDecoder().decode(plain));
    } finally { decrypting = false; }
  }

  // ---------- polling ----------
  let inflight = null, lastErr = "";
  function tick() {
    if (!inflight) inflight = doTick().finally(() => { inflight = null; });
    return inflight;
  }
  async function doTick() {
    try {
      const st = await getState();
      offset = st.now - Date.now();
      const firstLoad = !S;
      S = st;
      if (S.key && TASKS && Object.keys(S.tasks || {}).some(id => !TASKS.some(t => t.id === id))) TASKS = null; // new task added: reload list
      if (S.key && !TASKS) {
        try { await decryptTasks(S.key); lastErr = ""; }
        catch (e) { lastErr = "Не удалось открыть задания в этом браузере (" + (e && e.message || e) + "). Открой сайт в свежем Google Chrome."; }
      }
      announce(firstLoad);
      render();
      if (firstLoad) { try { fillLogin(); if (!me || S.roster.indexOf(me) < 0) openLogin(); } catch (e) {} }
    } catch (e) {
      lastErr = "Нет связи с сервером (" + (e && e.message || e) + "). Проверь интернет; если не помогает, открой сайт в Google Chrome.";
      if (!S) { $("#clockLabel").textContent = "Нет связи с сервером. Пробую снова…"; $("#tasksBox").innerHTML = `<div class="locked"><b>Нет связи</b>${esc(lastErr)}</div>`; }
    }
  }
  function schedule() {
    const ms = document.hidden ? 30000 : (S && S.phase === "live" ? 8000 : 15000);
    setTimeout(async () => { await tick(); schedule(); }, ms);
  }

  // ---------- clock ----------
  function fmt(ms) {
    ms = Math.max(0, ms); const s = Math.floor(ms / 1000);
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
  }
  function clock() {
    if (!S) return;
    const now = Date.now() + offset, hero = $(".hero"), prog = $("#tProgress"), L = 553;
    hero.classList.toggle("phase-live", S.phase === "live");
    hero.classList.toggle("phase-over", S.phase === "over");
    let phase = S.phase;
    if (phase === "wait" && S.start && now >= S.start) { tick(); phase = "live"; }
    if (phase === "live" && S.end && now >= S.end) { tick(); }
    if (S.phase === "wait") {
      prog.style.strokeDashoffset = L;
      if (S.start) { $("#clockTime").textContent = fmt(S.start - now); $("#clockLabel").textContent = "до старта"; }
      else { $("#clockTime").textContent = "скоро"; $("#clockLabel").textContent = "ждём сигнала тренера"; }
    } else if (S.phase === "live") {
      const total = S.end - S.start, left = S.end - now;
      $("#clockTime").textContent = fmt(left); $("#clockLabel").textContent = S.frozen ? "осталось · табло заморожено" : "осталось";
      prog.style.strokeDashoffset = L * (1 - Math.max(0, left) / total);
    } else {
      $("#clockTime").textContent = "финиш"; $("#clockLabel").textContent = "контест завершён";
      prog.style.strokeDashoffset = 0;
    }
  }

  // ---------- render ----------
  function myEntry() { return S && S.board.find(b => b.n === me); }
  function mySolves() { if (S && S.mine) return S.mine.sv; const e = myEntry(); return e ? e.sv : []; }
  function myHints() { if (S && S.mine) return S.mine.h; const e = myEntry(); return e ? e.h.map(id => [id]) : []; }
  function solvedSet() { return new Set(mySolves().map(x => x[0])); }
  function myScore() {
    let sc = 0;
    mySolves().forEach(([id]) => { const t = S.tasks[id]; if (t) sc += t.v; });
    myHints().forEach(([id]) => { const t = S.tasks[id]; if (t) sc -= t.hc; });
    return sc;
  }

  function render() {
    if (!S) return;
    $("#meBtn").hidden = !me; $("#meBtn").textContent = me ? me : "";
    const e = myEntry();
    $("#myStats").hidden = !e;
    if (e) {
      $("#myRank").textContent = e.sv.length ? S.board.indexOf(e) + 1 : "–";
      $("#myRankLabel").textContent = S.frozen ? "место (заморожено)" : "место";
      $("#myScore").textContent = myScore();
      $("#mySolved").textContent = mySolves().length;
    }
    const hm = t => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bishkek" });
    const sub = { wait: "Задания откроются в момент старта. Пока выбери имя и прочитай правила.", live: "Контест идёт. Удачи!", over: "Время вышло. Смотри итоговое табло." };
    $("#heroSub").textContent = S.frozen ? `Табло заморожено в ${hm(S.freezeAt)}. Решай дальше: твои флаги засчитываются, итоги откроются на финише.` : sub[S.phase];
    $("#freezeNote").hidden = !S.frozen;
    if (S.frozen) $("#freezeNote").textContent = `Табло заморожено в ${hm(S.freezeAt)}: здесь видно положение на тот момент. Полные итоги появятся в ${hm(S.end)}.`;
    renderTasks(); renderBoard(); clock();
    if (openId && TASKS) refreshSheetMeta();
  }

  function renderTasks() {
    const box = $("#tasksBox");
    if (S.phase !== "wait" && !TASKS && lastErr) {
      box.innerHTML = `<div class="locked"><b>Задания не открылись</b>${esc(lastErr)}</div>`;
      return;
    }
    if (S.phase === "wait" || !TASKS) {
      box.innerHTML = `<div class="locked"><b>Задания пока закрыты</b>Они появятся здесь автоматически, как только тренер даст старт. Обновлять страницу не нужно.</div>`;
      return;
    }
    const done = solvedSet();
    box.innerHTML = CATS.map(c => {
      const list = TASKS.filter(t => t.cat === c.name);
      if (!list.length) return "";
      const n = list.filter(t => done.has(t.id)).length;
      return `<section class="cat" style="--cc:var(${c.cls})"><div class="cat-head"><h2>${c.name}</h2><span>${n} из ${list.length}</span></div><div class="grid">` +
        list.map(t => {
          const ts = S.tasks[t.id] || { s: 0, v: t.base };
          return `<button class="task${done.has(t.id) ? " done" : ""}" data-id="${t.id}" type="button"><h3>${esc(t.title)}</h3>
            <div class="task-meta"><div class="pts">${ts.v}<small>очк.</small></div>
            <div class="solves">${ts.s ? `${ts.s} реш.` : "никто не решил"}${ts.fb ? `<br><span class="fb">first blood: ${esc(short(ts.fb))}</span>` : ""}</div></div></button>`;
        }).join("") + `</div></section>`;
    }).join("");
  }
  const short = n => { const p = n.split(" "); return p[0] + (p[1] ? " " + p[1][0] + "." : ""); };

  const PALETTE = ["#C7D96B", "#E0384A", "#45C9B6", "#9FB3E8", "#ECEFE4"];
  function renderBoard() {
    const ol = $("#board");
    const taskList = TASKS || [];
    ol.innerHTML = S.board.map((b, i) => {
      const sv = new Set(b.sv.map(x => x[0]));
      const bar = taskList.map(t => `<i style="${sv.has(t.id) ? `background:${catColor(t.cat)}` : ""}" title="${esc(t.title)}"></i>`).join("");
      return `<li class="brow${b.n === me ? " me-row" : ""}"><div class="rank${b.sv.length ? "" : " z"}">${b.sv.length ? i + 1 : "–"}</div>
        <div><div class="bname">${esc(b.n)}</div>${taskList.length ? `<div class="bbar">${bar}</div>` : ""}</div>
        <div class="bscore">${b.sc}<small>${b.sv.length} реш.${b.h.length ? `, подсказок ${b.h.length}` : ""}</small></div></li>`;
    }).join("");
    drawChart();
  }

  function drawChart() {
    const svg = $("#chart"), leg = $("#chartLegend");
    const W = 640, H = 240, P = 8;
    const top = S.board.filter(b => b.sv.length).slice(0, 5);
    if (!S.start || !top.length) { svg.innerHTML = `<text x="320" y="125" text-anchor="middle" fill="#7C8468" font-size="15">График появится после первых решений</text>`; leg.innerHTML = ""; return; }
    const t0 = S.start, t1 = Math.min(Date.now() + offset, S.end || Date.now());
    const maxScore = Math.max(...top.map(b => b.sc), 1);
    const X = t => P + (W - 2 * P) * Math.min(1, Math.max(0, (t - t0) / Math.max(1, t1 - t0)));
    const Y = v => H - P - (H - 2 * P) * Math.max(0, v) / maxScore;
    let grid = "";
    for (let k = 1; k <= 3; k++) { const y = Y(maxScore * k / 4); grid += `<line x1="${P}" x2="${W - P}" y1="${y}" y2="${y}" stroke="#2A301C" stroke-width="1"/>`; }
    const lines = top.map((b, i) => {
      const pts = b.sv.slice().sort((a, c) => a[1] - c[1]);
      let acc = 0, d = `M${X(t0)},${Y(0)}`;
      pts.forEach(([id, t]) => { d += ` H${X(t)}`; acc += (S.tasks[id] ? S.tasks[id].v : 0); d += ` V${Y(acc)}`; });
      d += ` H${X(t1)}`;
      return `<path d="${d}" fill="none" stroke="${PALETTE[i]}" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
    }).join("");
    svg.innerHTML = grid + lines;
    leg.innerHTML = top.map((b, i) => `<span><i style="background:${PALETTE[i]}"></i>${esc(b.n)}</span>`).join("");
  }

  // ---------- events (toasts) ----------
  function toast(html, kind) {
    const d = document.createElement("div"); d.className = "toast " + (kind || ""); d.innerHTML = html;
    $("#toasts").appendChild(d); setTimeout(() => d.remove(), 6000);
  }
  function announce(firstLoad) {
    const ev = S.events || [];
    const key = e => e.t + "|" + e.n + "|" + e.id;
    if (seenEvents === null || firstLoad) { seenEvents = new Set(ev.map(key)); return; }
    ev.forEach(e => {
      if (seenEvents.has(key(e))) return;
      seenEvents.add(key(e));
      if (e.fb && e.n !== me && TASKS) {
        const t = TASKS.find(x => x.id === e.id);
        toast(`<b>First blood!</b> ${esc(e.n)} первым решил «${esc(t ? t.title : e.id)}»`, "blood");
      }
    });
  }

  // <dialog> fallback for old iOS / in-app browsers
  const isOpen = d => d.hasAttribute("open");
  function showDlg(d) {
    if (typeof d.showModal === "function") { try { if (!d.open) d.showModal(); return; } catch (e) {} }
    d.setAttribute("open", ""); d.classList.add("dlg-fb"); document.body.classList.add("dlg-on");
  }
  function hideDlg(d) {
    if (typeof d.close === "function" && d.open) { try { d.close(); } catch (e) {} }
    d.removeAttribute("open"); d.classList.remove("dlg-fb");
    if (!document.querySelector("dialog[open]")) document.body.classList.remove("dlg-on");
  }

  // ---------- task sheet ----------
  const sheet = $("#sheet");
  function hintsKey() { return "ctf_hints_" + CONTEST + "_" + me; }

  function openTask(id) {
    const t = TASKS.find(x => x.id === id); if (!t) return;
    openId = id;
    const hints = store.get(hintsKey(), {});
    const files = t.files.map((f, i) => {
      let shown = f.kind === "text" ? f.data : (f.show === "hex" ? b64hex(f.data) : f.data);
      if (f.hideAfter && shown.indexOf(f.hideAfter) > 0) shown = shown.slice(0, shown.indexOf(f.hideAfter));
      const label = f.kind === "text" ? "текст" : (f.show === "hex" ? "hex" : "Base64");
      return `<div class="file"><div class="file-head"><b>${esc(f.name)}</b><div class="row" style="margin:0">
        <button class="btn" data-copy="${i}" type="button">Копировать ${label}</button>
        <button class="btn" data-dl="${i}" type="button">Скачать файл</button></div></div>
        <pre>${esc(shown.length > 6000 ? shown.slice(0, 6000) + "\n… (дальше обрезано, жми «Копировать» или «Скачать»)" : shown)}</pre></div>`;
    }).join("");
    const isCmd = t.desc.includes("$ ");
    sheet.innerHTML = `<div class="sheet-in" style="--cc:${catColor(t.cat)}">
      <div class="sheet-top"><div><span class="tag">${esc(t.cat)}</span><h2 id="sheetTitle">${esc(t.title)}</h2></div>
      <button class="x" type="button" aria-label="Закрыть" data-close>×</button></div>
      <div class="desc${isCmd ? " desc-cmd" : ""}">${esc(t.desc)}</div>
      <div id="sheetMeta" class="cc-link"></div>
      ${files}
      <a class="cc-link" href="https://gchq.github.io/CyberChef/" target="_blank" rel="noopener">Открыть CyberChef</a>
      <div id="flagArea"></div>
      ${t.hintCost ? `<div class="hintbox" id="hintBox">${hints[id] ? `<b>Подсказка</b><div class="hinttext">${esc(hints[id])}</div>` : `<button class="btn warn" id="hintBtn" type="button">Открыть подсказку (−${t.hintCost} очков)</button>`}</div>` : ""}
    </div>`;
    sheet.querySelectorAll("[data-copy]").forEach(b => b.onclick = () => copyFile(t.files[+b.dataset.copy], b));
    sheet.querySelectorAll("[data-dl]").forEach(b => b.onclick = () => dlFile(t.files[+b.dataset.dl]));
    sheet.querySelector("[data-close]").onclick = closeTask;
    const hb = sheet.querySelector("#hintBtn"); if (hb) hb.onclick = () => askHint(t, hb);
    showDlg(sheet);
    refreshSheetMeta();
  }
  function refreshSheetMeta() {
    const t = TASKS.find(x => x.id === openId); if (!t || !isOpen(sheet)) return;
    const ts = S.tasks[t.id] || { s: 0, v: t.base };
    $("#sheetMeta").textContent = `Сейчас стоит ${ts.v} очк. Решили: ${ts.s}.`;
    const fa = $("#flagArea");
    const done = solvedSet().has(t.id);
    const want = done ? "done" : S.phase === "live" ? "form" : "closed";
    if (fa.dataset.mode === want) return;
    fa.dataset.mode = want;
    if (want === "done") fa.innerHTML = `<div class="solved-banner">Решено! Флаг засчитан.</div>`;
    else if (want === "closed") fa.innerHTML = `<div class="solved-banner" style="color:var(--mute)">Приём флагов закрыт.</div>`;
    else {
      fa.innerHTML = `<form class="flagform" autocomplete="off"><input name="flag" placeholder="Akylman{...}" aria-label="Флаг" spellcheck="false" autocapitalize="off"><button class="btn primary" type="submit">Сдать флаг</button></form><div class="msg" id="flagMsg"></div>`;
      fa.querySelector("form").onsubmit = ev => { ev.preventDefault(); submitFlag(t, fa.querySelector("input"), fa.querySelector("button")); };
    }
  }
  function closeTask() { openId = null; hideDlg(sheet); }
  sheet.addEventListener("close", () => { openId = null; });
  sheet.addEventListener("click", e => { if (e.target === sheet) closeTask(); });

  function b64bytes(b64) { return Uint8Array.from(atob(b64), c => c.charCodeAt(0)); }
  function b64hex(b64) { return Array.from(b64bytes(b64), b => b.toString(16).padStart(2, "0")).join(""); }
  function fileText(f) { return f.kind === "text" ? f.data : (f.show === "hex" ? b64hex(f.data) : f.data); }
  async function copyFile(f, btn) {
    const txt = fileText(f);
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    const old = btn.textContent; btn.textContent = "Скопировано"; setTimeout(() => btn.textContent = old, 1500);
  }
  function dlFile(f) {
    const blob = f.kind === "text" ? new Blob([f.data], { type: "text/plain" }) : new Blob([b64bytes(f.data)], { type: "application/octet-stream" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = f.name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  async function submitFlag(t, input, btn) {
    const flag = input.value.trim(), msg = $("#flagMsg");
    if (!flag) { msg.className = "msg bad"; msg.textContent = "Вставь флаг."; return; }
    btn.disabled = true; msg.className = "msg"; msg.textContent = "Проверяю…";
    try {
      const r = await post({ action: "submit", name: me, task: t.id, flag });
      if (!r.ok) { msg.className = "msg bad"; msg.textContent = r.msg || "Не получилось отправить."; }
      else if (r.correct) {
        msg.className = "msg good"; msg.textContent = r.first ? "Верно! И ты первый — first blood!" : "Верно! Флаг засчитан.";
        celebrate(r.first);
        if (window.ctfFx) window.ctfFx.boom();
        toast(r.first ? `<b>First blood!</b> «${esc(t.title)}» — ты первый.` : `<b>+ «${esc(t.title)}»</b> решено.`, r.first ? "blood" : "good");
        await tick();
      } else { msg.className = "msg bad"; msg.textContent = "Неверный флаг. Проверь, нет ли лишних пробелов."; input.select(); if (window.ctfFx) window.ctfFx.fail(); }
    } catch (e) { msg.className = "msg bad"; msg.textContent = "Нет связи с сервером. Попробуй ещё раз."; }
    btn.disabled = false;
  }

  async function askHint(t, btn) {
    if (btn.dataset.confirm !== "1") { btn.dataset.confirm = "1"; btn.textContent = `Точно? Спишется ${t.hintCost} очков. Нажми ещё раз`; return; }
    if (S.phase !== "live") { btn.textContent = "Подсказки доступны только во время контеста"; return; }
    btn.disabled = true; btn.textContent = "Открываю…";
    try {
      const r = await post({ action: "hint", name: me, task: t.id });
      if (r.ok) {
        const h = store.get(hintsKey(), {}); h[t.id] = r.hint; store.set(hintsKey(), h);
        $("#hintBox").innerHTML = `<b>Подсказка</b><div class="hinttext">${esc(r.hint)}</div>`;
        tick();
      } else { btn.disabled = false; btn.dataset.confirm = ""; btn.textContent = r.msg || "Не получилось"; }
    } catch (e) { btn.disabled = false; btn.dataset.confirm = ""; btn.textContent = "Нет связи, попробуй ещё раз"; }
  }

  function celebrate(blood) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const c = document.createElement("canvas"); c.className = "burst"; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const g = c.getContext("2d"), cols = blood ? ["#E0384A", "#FF6B7A", "#C7D96B"] : ["#C7D96B", "#45C9B6", "#ECEFE4"];
    const ps = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 3, r: 3 + Math.random() * 4, c: cols[Math.floor(Math.random() * 3)], a: 1 }));
    let f = 0;
    (function step() {
      g.clearRect(0, 0, c.width, c.height);
      ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .45; p.a -= .012; g.globalAlpha = Math.max(0, p.a); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.r, p.r * 1.6); });
      if (++f < 90) requestAnimationFrame(step); else c.remove();
    })();
  }

  // ---------- login ----------
  const login = $("#login");
  function fillLogin() {
    const sel = $("#loginSelect");
    sel.innerHTML = `<option value="">Выбери имя</option>` + S.roster.map(n => `<option${n === me ? " selected" : ""}>${esc(n)}</option>`).join("");
    $("#loginPin").value = pin || "";
    $("#loginMsg").textContent = ""; $("#loginMsg").className = "msg";
    $("#loginGo").disabled = !sel.value;
  }
  function openLogin() { if (S) fillLogin(); showDlg(login); }
  const loginCanGo = () => $("#loginSelect").value && /^\d{4}$/.test($("#loginPin").value.trim());
  $("#loginSelect").onchange = () => { $("#loginGo").disabled = !loginCanGo(); };
  $("#loginPin").oninput = () => { $("#loginGo").disabled = !loginCanGo(); };
  $("#loginGo").onclick = async () => {
    const name = $("#loginSelect").value, p = $("#loginPin").value.trim();
    const btn = $("#loginGo"); btn.disabled = true; const old = btn.textContent; btn.textContent = "Проверяю…";
    try {
      const r = await fetch(API, { method: "POST", body: JSON.stringify({ c: CONTEST, action: "login", name, pin: p }) }).then(x => x.json());
      if (!r.ok) { $("#loginMsg").className = "msg bad"; $("#loginMsg").textContent = r.msg || "Не удалось войти."; btn.disabled = false; btn.textContent = old; return; }
      me = name; pin = p; store.set(MEKEY, me); store.set(PINKEY, pin);
      btn.textContent = old; hideDlg(login); render(); tick();
    } catch (e) { $("#loginMsg").className = "msg bad"; $("#loginMsg").textContent = "Нет связи с сервером."; btn.disabled = false; btn.textContent = old; }
  };
  login.addEventListener("cancel", e => { if (!me) e.preventDefault(); });
  $("#meBtn").onclick = openLogin;

  // ---------- tabs & events ----------
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => {
    document.querySelectorAll(".tabs button").forEach(x => x.setAttribute("aria-selected", x === b));
    ["tasks", "board", "rules"].forEach(n => $("#tab-" + n).hidden = n !== b.dataset.tab);
    if (b.dataset.tab === "board" && S) drawChart();
  });
  $("#tasksBox").addEventListener("click", e => { const b = e.target.closest(".task"); if (b && me) openTask(b.dataset.id); else if (b) openLogin(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });

  setInterval(clock, 1000);
  tick().then(schedule);
})();
