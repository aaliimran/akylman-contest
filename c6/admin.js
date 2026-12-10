(function () {
  "use strict";
  const API = window.CTF_API, CONTEST = window.CTF_CONTEST || "c6";
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function key() { return sessionStorage.getItem("ct6_admin_key") || ""; }
  $("#key").value = key();
  $("#saveKey").onclick = () => {
    sessionStorage.setItem("ct6_admin_key", $("#key").value.trim());
    $("#keyMsg").className = "msg ok"; $("#keyMsg").textContent = "Сохранено на эту вкладку.";
  };

  async function adminPost(sub, extra) {
    const r = await fetch(API, { method: "POST", body: JSON.stringify(Object.assign({ c: CONTEST, action: "admin", key: key(), sub }, extra || {})) });
    return r.json();
  }
  async function getState() {
    const r = await fetch(API + "?t=" + Date.now() + "&ct=" + CONTEST, { cache: "no-store" });
    return r.json();
  }

  async function refreshState() {
    try {
      const s = await getState();
      const fmt = t => t ? new Date(t).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" }) : "—";
      $("#stateBox").innerHTML = `фаза: <b>${esc(s.phase)}</b> &nbsp;·&nbsp; старт: ${fmt(s.start)} &nbsp;·&nbsp; конец: ${fmt(s.end)} &nbsp;·&nbsp; заморожено: <b>${s.frozen}</b> &nbsp;·&nbsp; заморозка в: ${fmt(s.freezeAt)}`;
    } catch (e) { $("#stateBox").textContent = "Нет связи с сервером."; }
  }
  $("#refreshState").onclick = refreshState;
  refreshState();

  let LOG = [];
  $("#loadLog").onclick = async () => {
    $("#logBox").textContent = "Загружаю…";
    const r = await adminPost("log");
    if (!r.ok) { $("#logBox").innerHTML = `<span class="msg bad">${esc(r.msg || "Ошибка")}</span>`; return; }
    LOG = r.log.slice().sort((a, b) => b[0] - a[0]);
    renderLog();
  };
  $("#logFilter").oninput = renderLog;
  function renderLog() {
    const f = $("#logFilter").value.trim().toLowerCase();
    const rows = LOG.filter(r => !f || (r[1] + " " + r[2]).toLowerCase().includes(f));
    $("#logBox").innerHTML = `<table><tr><th>Время</th><th>Имя</th><th>Задание</th><th>Тип</th><th>Ответ</th></tr>` +
      rows.map(r => `<tr><td>${new Date(r[0]).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" })}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td class="${esc(r[3])}">${esc(r[3])}</td><td>${esc(String(r[4] || ""))}</td></tr>`).join("") +
      `</table><p>Всего строк: ${rows.length}</p>`;
  }

  $("#doReset").onclick = async () => {
    const name = $("#rName").value.trim(), task = $("#rTask").value.trim();
    if (!name) { $("#resetMsg").className = "msg bad"; $("#resetMsg").textContent = "Укажи имя."; return; }
    const r = await adminPost("reset", { name, task });
    $("#resetMsg").className = "msg " + (r.ok ? "ok" : "bad");
    $("#resetMsg").textContent = r.ok ? "Сброшено." : (r.msg || "Ошибка.");
  };

  $("#doExtend").onclick = async () => {
    const names = $("#eNames").value.trim(), until = $("#eUntil").value.trim();
    const r = await adminPost("extend", { names, until });
    $("#extendMsg").className = "msg " + (r.ok ? "ok" : "bad");
    $("#extendMsg").textContent = r.ok ? "Применено." : (r.msg || "Ошибка.");
  };

  function freeze(mode) {
    return async () => {
      const r = await adminPost("freeze", { mode });
      $("#freezeMsg").className = "msg " + (r.ok ? "ok" : "bad");
      $("#freezeMsg").textContent = r.ok ? "Готово: " + (mode || "авто") : (r.msg || "Ошибка.");
    };
  }
  $("#frOn").onclick = freeze("ON");
  $("#frOff").onclick = freeze("OFF");
  $("#frAuto").onclick = freeze("");
})();
