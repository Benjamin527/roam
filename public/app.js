"use strict";
const $ = (s) => document.querySelector(s);
const app = $("#app"),
  modal = $("#modal");
const demo = !!window.ROAM_PREVIEW;
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const id = () => crypto.randomUUID();
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => new Date(d).toISOString().slice(0, 10);
const dateAt = (date, n) => iso(Date.parse(date) + n * 86400000);
const fmt = (d) => d.slice(5).replace("-", ".");
const weekday = (d) => "日一二三四五六"[new Date(d).getUTCDay()];
const money = (n) =>
  Number(n).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const icons = {
  plane: "M21 3 3 10l7 3 3 8 8-18ZM10 13l6-5",
  route:
    "M7 7h10a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h9M7 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  map: "m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15",
  ticket: "M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM15 6v2m0 3v2m0 3v2",
  wallet: "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m1 4h-6v4h6Z",
  photo: "M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5M17 8h.01",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  plus: "M12 5v14M5 12h14",
  down: "m6 9 6 6 6-6",
  next: "m9 6 6 6-6 6",
  prev: "m15 6-6 6 6 6",
  pin: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  bed: "M3 5v15M3 16h18v4M3 10h7v6m0-7h8a3 3 0 0 1 3 3v4",
  food: "M4 3v6q3 4 6 0V3M7 3v18M19 21V3q-6 4-4 11h4",
  edit: "m4 16 13-13 4 4L8 20l-5 1Zm11-11 4 4",
  check: "m4 12 5 5L20 6",
  close: "m6 6 12 12M6 18 18 6",
  cal: "M4 5h16v16H4ZM4 10h16M8 3v4m8-4v4",
  play: "m7 4 13 8-13 8Z",
  bag: "M4 7h16v13H4ZM9 7V4h6v3M8 8v11m8-11v11",
};
const ic = (k) =>
  `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k] || icons.pin}"/></svg>`;
const btn = (a, label, cls = "", hint = "") =>
  `<button type="button" class="${cls}" data-act="${a}" ${hint ? 'aria-label="' + hint + '" title="' + hint + '"' : ""}>${label}</button>`;
const tabs = [
  ["route", "行程"],
  ["map", "地图"],
  ["ticket", "票夹"],
  ["wallet", "账本"],
  ["photo", "足迹"],
];
const types = {
  游览: "pin",
  交通: "plane",
  住宿: "bed",
  美食: "food",
  其他: "bag",
};
const rates = {
  CNY: 1,
  MYR: 1.6,
  VND: 0.00027,
  USD: 7,
  KHR: 0.00175,
  SGD: 5.2,
  THB: 0.21,
  JPY: 0.046,
  EUR: 7.8,
  HKD: 0.9,
};
const cities = {
  上海: [31.2304, 121.4737, 8],
  吉隆坡: [3.139, 101.687, 8],
  槟城: [5.414, 100.329, 8],
  暹粒: [13.363, 103.856, 7],
  胡志明市: [10.776, 106.7, 7],
  岘港: [16.054, 108.202, 7],
  顺化: [16.463, 107.59, 7],
  河内: [21.0285, 105.854, 7],
  下龙湾: [20.91, 107.18, 7],
  宁平: [20.25, 105.974, 7],
  新加坡: [1.29, 103.85, 8],
  曼谷: [13.756, 100.502, 7],
  东京: [35.68, 139.69, 9],
};
function newTrip(name, start, places) {
  return {
    id: id(),
    name,
    days: places.map((city, i) => ({
      date: dateAt(start, i),
      city,
      lat: cities[city]?.[0] ?? "",
      lng: cities[city]?.[1] ?? "",
      offset: cities[city]?.[2] ?? 8,
    })),
    events: [],
    costs: [],
    docs: [],
  };
}
function sample() {
  const t = newTrip("越南 · 山海之间", "2030-04-12", [
    "河内",
    "河内",
    "下龙湾",
    "下龙湾",
    "宁平",
    "宁平",
    "河内",
  ]);
  t.sample = true;
  t.events = t.days.flatMap((d, day) =>
    [
      [
        ["08:30", "交通", "抵达河内", "内排国际机场 → 老城区"],
        ["11:00", "住宿", "寄存行李", "还剑湖附近"],
        ["14:30", "游览", "漫步三十六行街", "从东河门出发"],
        ["18:00", "美食", "街边烤肉米线", ""],
      ],
      [
        ["09:00", "游览", "文庙"],
        ["15:30", "美食", "鸡蛋咖啡"],
      ],
      [
        ["07:30", "交通", "河内 → 下龙湾"],
        ["12:00", "游览", "登船游览"],
      ],
      [["06:00", "游览", "海上日出"]],
      [["09:00", "交通", "前往宁平"]],
      [["09:30", "游览", "长安泛舟"]],
      [["12:00", "交通", "返回河内"]],
    ][day].map(([time, type, title, note = ""]) => ({
      id: id(),
      day,
      time,
      type,
      title,
      note,
      status: "计划中",
    })),
  );
  return t;
}
let trips = [],
  rev = 0,
  index = 0,
  day = 0,
  page = 0,
  readonly = false,
  playing,
  toastTimer,
  busy = false;
const trip = () => trips[index],
  here = () => trip().days[day];
const today = (d) => iso(Date.now() + Number(d.offset) * 3600000);
const current = (t) =>
  Math.max(
    0,
    t.days.findIndex((d) => d.date === today(d)),
  );
const total = (t) => t.costs.reduce((n, c) => n + c.amount * c.rate, 0);
function toast(s) {
  (modal.open ? modal : document.body).append($("#toast"));
  $("#toast").textContent = s;
  $("#toast").className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").className = ""), 3000);
}
function show(title, body) {
  document.body.append($("#toast"));
  modal.innerHTML = `<header><h2>${esc(title)}</h2>${btn("close", ic("close"), "round", "关闭")}</header>${body}`;
  if (!modal.open) modal.showModal();
}
// Keep the editor nodes (including unsaved fields and handlers) across prompts.
function confirmChange(message, label = "确认删除") {
  document.body.append($("#toast"));
  const previous = [...modal.childNodes];
  const focus = document.activeElement;
  modal.innerHTML = `<h2 id="question">${esc(message)}</h2>
    <footer class="confirmation"><button class="outline">取消</button>
    <button class="primary">${esc(label)}</button></footer>`;
  modal.setAttribute("aria-labelledby", "question");
  return new Promise((resolve) => {
    function finish(accepted) {
      modal.oncancel = null;
      modal.removeAttribute("aria-labelledby");
      modal.replaceChildren(...previous);
      focus?.focus();
      resolve(accepted);
    }
    modal.oncancel = (event) => {
      event.preventDefault();
      finish(false);
    };
    const [cancel, accept] = modal.querySelectorAll("button");
    cancel.onclick = () => finish(false);
    accept.onclick = () => finish(true);
    cancel.focus();
  });
}
async function api(path, method = "GET", body) {
  const r = await fetch("/api/" + path, {
    method,
    body,
    headers: { "X-Roam": "1" },
  });
  const result = await r.json();
  if (!r.ok)
    throw Object.assign(Error(result.error || "请求失败"), {
      status: r.status,
    });
  return result;
}
function snapshot() {
  if (!demo && localStorage.offline === "yes") {
    const copy = structuredClone(trips);
    for (const t of copy) {
      t.docs = [];
      t.costs = [];
    }
    localStorage.setItem("roamOffline", JSON.stringify(copy));
  }
}
async function save(next, select = index, which = day) {
  if (readonly) throw Error("离线副本仅可阅读，请联网后刷新");
  if (busy) throw Error("正在保存，请稍候");
  busy = true;
  try {
    if (demo) localStorage.setItem("roamDemo", JSON.stringify(next));
    else
      rev = (await api("trips", "PUT", JSON.stringify({ rev, trips: next })))
        .rev;
    trips = next;
    index = select;
    day = which;
    try {
      snapshot();
    } catch {
      toast("本机缓存未更新");
    }
    modal.close();
    render();
  } finally {
    busy = false;
  }
}
function login() {
  app.innerHTML = `<main class="welcome"><section><div class="brand"><img src="/icon.svg" alt="">Roam</div><h1>下一站，去哪里？</h1><form id="login"><label>私人旅行手记<input required type="password" name="password" placeholder="输入访问密码" autocomplete="current-password"></label><button class="primary">进入我的旅程 ${ic("next")}</button></form></section></main>`;
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api("login", "POST", e.target.password.value);
      await boot(true);
    } catch (err) {
      toast(err.message);
    }
  };
}
async function boot(justLogged = false) {
  try {
    if (demo)
      trips = JSON.parse(localStorage.getItem("roamDemo") || "null") ?? [
        sample(),
      ];
    else ({ trips, rev } = await api("trips"));
    readonly = false;
    snapshot();
  } catch (err) {
    if (err.status === 401) {
      localStorage.removeItem("roamOffline");
      login();
      if (justLogged) toast("请使用 HTTPS 或检查 Cookie 配置");
      return;
    }
    if (!err.status && localStorage.roamOffline) {
      trips = JSON.parse(localStorage.roamOffline);
      readonly = true;
    } else {
      app.innerHTML = "<main>暂时无法读取旅程，请联网刷新。</main>";
      return;
    }
  }
  index = Math.max(
    0,
    trips.findIndex((t) => t.id === localStorage.roamSelected),
  );
  day = trip() ? current(trip()) : 0;
  page = 0;
  render();
}
function render(change) {
  const t = trip();
  const nav = t
    ? tabs
        .map(([i, label], n) =>
          btn("tab:" + n, ic(i) + label, n === page ? "active" : ""),
        )
        .join("")
    : "";
  app.innerHTML = `<div class="top"><header><div class="brand"><img src="/icon.svg" alt="">Roam</div><nav>${nav}</nav><div class="actions">${t ? btn("trips", ic("bag") + "我的旅程" + ic("down"), "switch") : ""}${btn("settings", ic("settings"), "round", "设置")}</div></header></div>
 <main>${readonly ? '<div class="notice">离线阅读 · 仅限行程，联网后请刷新</div>' : demo ? '<div class="notice">本机预览 · 修改只保存在此浏览器</div>' : ""}
 ${t ? hero(t) + [timeline, mapPage, documents, ledger, album][page](t) : empty()}</main>`;
  if (t) {
    if (change === "tab") $("main").classList.add("switch-page");
    if (change === "day" || change === "stop") $(".grid").classList.add("switch-day");
    localStorage.roamSelected = t.id;
    const rail = $(".days"),
      sel = $(".days .selected");
    if (rail && rail.scrollWidth <= rail.clientWidth)
      document
        .querySelectorAll(".rail>.round")
        .forEach((el) => (el.style.display = "none"));
    if (rail)
      rail.scrollLeft =
        sel.offsetLeft -
        rail.offsetLeft -
        rail.offsetWidth / 2 +
        sel.offsetWidth / 2;
    if (page === 1) drawMap();
  }
}
function empty() {
  return `<div class="hero intro"><small>ROAM &nbsp; / &nbsp; TRAVEL JOURNAL</small><h1>从第一站开始</h1><p>新建旅程，或导入一份已有的计划。</p></div><div class="tools center">${btn("new", ic("plus") + "新建旅程", "primary")}${btn("import", "导入行程", "outline")}${btn("sample", "体验示例", "outline")}</div>`;
}
function hero(t) {
  const cover = !demo && !readonly &&
    t.docs.find((d) => d.photo && d.mime?.startsWith("image"));
  const background = cover
    ? ` style="--cover:url(/api/files/${encodeURIComponent(cover.file)})"`
    : "";
  const ds = t.days,
    first = ds[0].date,
    last = ds.at(-1).date;
  const count = new Set(ds.map((d) => d.city).filter(Boolean)).size;
  const left = Math.round(
    (Date.parse(first) - Date.parse(today(ds[0]))) / 86400000,
  );
  return `<div class="hero"${background}><small>TRAVEL JOURNAL &nbsp; / &nbsp; ${first.slice(0, 4)} ${t.sample ? " · 示例" : ""}</small><h1>${esc(t.name)}</h1>
 <p>${ic("cal")}${first.replaceAll("-", ".")} — ${first.slice(0, 4) === last.slice(0, 4) ? fmt(last) : last.replaceAll("-", ".")}<i></i>${ds.length} 天 · ${count} 座城市</p>
 <div class="status"><b></b>${left > 0 ? "距出发 " + left + " 天" : left <= -ds.length ? "旅程已结束" : "旅途第 " + (1 - left) + " 天"}</div>${btn("rename", ic("edit"), "glass", "编辑旅程")}</div>`;
}
function timeline(t) {
  const d = here();
  return `<div class="rail">${btn("prev", ic("prev"), "round", "向前翻页")}<div class="days">${t.days.map((a, n) => btn("day:" + n, `<span>${fmt(a.date)} 周${weekday(a.date)}</span><strong>${esc(a.city || "待安排")}</strong>`, n === day ? "selected" : "")).join("")}</div>${btn("next", ic("next"), "round", "向后翻页")}</div>
 <div class="grid"><section><header><div><small>DAY ${pad(day + 1)} &nbsp; / &nbsp; ${fmt(d.date)}</small><h2>${esc(d.city || "待安排")}${btn("city", ic("edit"), "mini", "编辑城市和时区")}</h2></div>${btn("event", ic("plus") + "添加安排", "primary")}</header>
 <div class="list">${events(t)}</div></section>
 <aside><section><header><h3>${ic("route")}旅程路线</h3>${btn("tab:1", "查看地图" + ic("next"), "link")}</header>${stops(t)}</section>
 <section><header><h3>${ic("wallet")}本次支出</h3>${btn("cost", ic("plus") + "记一笔", "link")}</header><div class="amount">¥ ${money(total(t))}</div><p class="muted">共 ${t.costs.length} 笔 · 已折算人民币</p></section>
 <section><header><h3>${ic("sun")}当地天气</h3>${btn("weather", "查询天气", "link")}</header><div id="weather" class="muted">${cachedWeather(d)}</div></section></aside></div>`;
}
function events(t) {
  const list = t.events
    .filter((a) => a.day === day)
    .sort((a, b) => a.time.localeCompare(b.time));
  return (
    list
      .map((a) =>
        btn(
          "event:" + a.id,
          `<time>${esc(a.time)}</time><b class="bubble ${types[a.type]}">${ic(types[a.type])}</b><span class="info"><strong>${esc(a.title)}</strong>${a.note ? "<em>" + esc(a.note) + "</em>" : ""}</span><span class="tag ${a.status === "已确认" ? "ok" : ""}">${esc(a.status)}</span>${ic("next")}`,
          "event",
        ),
      )
      .join("") || '<div class="blank">这一天还空着，添加第一项安排吧。</div>'
  );
}
function unique(t) {
  return t.days
    .map((d, i) => ({ ...d, i }))
    .filter((d, i) => !i || t.days[i - 1].city !== d.city);
}
function stops(t) {
  const list = unique(t);
  return `<div class="stops">${list
    .map((d, n) => {
      const end = (list[n + 1]?.i ?? t.days.length) - 1;
      return btn(
        "stop:" + d.i,
        `<b></b><strong>${esc(d.city || "待安排")}</strong><span>${fmt(d.date)}${end > d.i ? " – " + fmt(t.days[end].date) : ""}</span>`,
        d.i <= day && day <= end ? "now" : "",
      );
    })
    .join("")}</div>`;
}
function panel(title, action, inside) {
  return `<section class="wide"><header><h2>${title}</h2>${action}</header>${inside}</section>`;
}
function ledger(t) {
  return panel(
    "旅行账本",
    btn("cost", ic("plus") + "记一笔", "primary"),
    `<div class="strip"><small>总支出 · CNY</small><div class="amount">¥ ${money(total(t))}</div></div>` +
      [...t.costs]
        .sort((a, b) => a.day - b.day)
        .map((c) =>
          btn(
            "cost:" + c.id,
            `<time>${fmt(t.days[c.day].date)}</time><span class="info"><strong>${esc(c.title)}</strong><em>${esc(c.currency)} ${c.amount} × ${c.rate}</em></span><strong>¥ ${money(c.amount * c.rate)}</strong>${ic("next")}`,
            "row",
          ),
        )
        .join("") +
      (!t.costs.length
        ? '<div class="blank">记录第一笔旅费，汇率可按实际支付修改。</div>'
        : ""),
  );
}
function documents(t, photo = false) {
  const list = t.docs
    .filter((d) => !!d.photo === photo)
    .sort((a, b) => a.day - b.day);
  return panel(
    photo ? "旅行相册" : "随身票夹",
    btn(
      photo ? "photo" : "doc",
      ic("plus") + (photo ? "添加照片" : "添加票据"),
      "primary",
    ),
    `<div class="cards">${list.map((a) => btn("view:" + a.id, `${a.mime.startsWith("image") ? '<img loading="lazy" alt="" src="/api/files/' + a.file + '">' : ic("ticket")}<strong>${esc(a.title)}</strong><em>${fmt(t.days[a.day].date)} · ${esc(t.days[a.day].city)}</em>`, "card")).join("")}</div>` +
      (!list.length
        ? `<div class="blank">${demo ? "附件需要登录服务器版。" : photo ? "上传照片，记录这座城市的瞬间。" : "保存机票、车票与预订单，支持图片及 PDF。"}</div>`
        : ""),
  );
}
function album(t) {
  const visited = new Map();
  for (const journey of trips) {
    if (journey.sample) continue;
    for (const d of journey.days) {
      if (!d.visited || d.date > today(d)) continue;
      if (!visited.has(d.city) || d.date < visited.get(d.city))
        visited.set(d.city, d.date);
    }
  }
  const stamps = [...visited].map(([city, date]) =>
    `<span class="stamp" title="${esc(city)}"><span aria-hidden="true">✦</span><strong>${esc(city)}</strong><time datetime="${esc(date)}">${esc(date.replaceAll("-", "."))}</time></span>`,
  );
  return (
    panel(
      "我的足迹",
      btn("visited", here().visited ? "取消到访标记" : "标记已到访", "outline"),
      `<p>${fmt(here().date)} · ${esc(here().city)} &nbsp; ${btn("tab:0", "切换日期", "link")}</p><p class="muted">累计到访 ${visited.size} 座城市 · 仅统计已标记且日期已到的正式旅程</p><div class="stamps">${stamps.join("")}</div>`,
    ) + documents(t, true)
  );
}

let tiles = false,
  zoom = 0;
const located = (d) =>
  d.lat !== "" &&
  d.lng !== "" &&
  Math.abs(d.lat) <= 85 &&
  Math.abs(d.lng) <= 180;
function mapPage(t) {
  return `<div class="grid wide"><section><header><h2>旅程地图</h2>${btn("play", ic("play") + (playing ? "暂停" : "回放"), "outline")}</header>
 ${demo ? "" : '<p><a class="link" href="/api/roam-journal" target="_blank" rel="noopener noreferrer">行程相册 · 添加照片与放映</a></p>'}
 <div class="map" id="map"></div><div class="tools">${btn("zoomout", "−", "round", "缩小")}${btn("zoomin", "+", "round", "放大")}${btn("fit", "全程", "link")}${btn("tiles", tiles ? "关闭底图" : "加载在线底图", "link")}</div>
 <p class="muted">${tiles ? '在线底图 · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>' : "路线示意 · 开启底图会向 OpenStreetMap 请求地图瓦片"} · 仅连接已设坐标的城市</p>
 </section><aside><section><header><h3>${ic("pin")}<span id="mapCity">${esc(here().city)}</span></h3>${btn("city", "编辑坐标", "link")}</header>${stops(t)}${btn("tab:0", "查看当日行程" + ic("next"), "primary")}</section></aside></div>`;
}
function drawMap() {
  const el = $("#map");
  if (!el) return;
  const w = el.clientWidth,
    h = el.clientHeight;
  const pts = unique(trip())
    .filter(located)
    .map((d) => ({
      ...d,
      x: (Number(d.lng) + 180) / 360,
      y: (1 - Math.asinh(Math.tan((d.lat * Math.PI) / 180)) / Math.PI) / 2,
    }));
  if (!pts.length) {
    el.innerHTML = '<div class="blank">先为城市设置经纬度</div>';
    return;
  }
  const range = (k) => [
    Math.min(...pts.map((p) => p[k])),
    Math.max(...pts.map((p) => p[k])),
  ];
  const [l, r] = range("x"),
    [a, b] = range("y");
  const base = Math.max(
    0,
    Math.min(
      9,
      Math.floor(
        Math.log2(Math.min((w - 90) / (r - l), (h - 90) / (b - a)) / 256),
      ),
    ),
  );
  const z = Math.max(0, Math.min(15, base + zoom)),
    scale = 256 * 2 ** z;
  const focus = pts.filter((p) => p.i <= day).at(-1) || pts[0];
  const left = (zoom ? focus.x : (l + r) / 2) * scale - w / 2,
    top = (zoom ? focus.y : (a + b) / 2) * scale - h / 2;
  // A trip edit replaces the map element. Within one view only focus may move.
  const view = [tiles, z, left, top, w, h].join(",");
  if (el.dataset.view === view) {
    el.querySelector(".marker.focus")?.classList.remove("focus");
    el.querySelector(`[data-act="point:${focus.i}"]`)?.classList.add("focus");
    return;
  }
  el.dataset.view = view;
  let html = "";
  if (tiles)
    for (let x = Math.floor(left / 256); x < (left + w) / 256; x++)
      for (let y = Math.floor(top / 256); y < (top + h) / 256; y++) {
        if (x >= 0 && y >= 0 && x < 2 ** z && y < 2 ** z)
          html += `<img alt="" style="left:${x * 256 - left}px;top:${y * 256 - top}px" src="https://tile.openstreetmap.org/${z}/${x}/${y}.png">`;
      }
  for (const p of pts) {
    p.x = p.x * scale - left;
    p.y = p.y * scale - top;
  }
  html += `<svg width="100%" height="100%"><polyline points="${pts.map((p) => p.x + "," + p.y).join(" ")}" fill="none" stroke="#17847b" stroke-width="3" stroke-dasharray="6 5"/></svg>`;
  for (const p of pts)
    html += `<button class="marker ${p === focus ? "focus" : ""}" style="left:${p.x}px;top:${p.y}px" data-act="point:${p.i}"><b></b><span>${esc(p.city)}</span></button>`;
  el.innerHTML = html;
}
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  if (page === 1) resizeTimer = setTimeout(() => {
    if (page === 1) drawMap();
  }, 150);
});
function updateMapDay() {
  $("#mapCity").textContent = here().city;
  $(".stops .now")?.classList.remove("now");
  $(`.stops [data-act="stop:${day}"]`)?.classList.add("now");
  drawMap();
}
function updatePlayButton() {
  const button = $('[data-act="play"]');
  if (button) button.innerHTML = ic("play") + (playing ? "暂停" : "回放");
}
function pause() {
  clearInterval(playing);
  playing = null;
  updatePlayButton();
}
function play() {
  if (playing) return pause();
  const list = unique(trip());
  let pos = 0;
  const step = () => {
    day = list[pos++].i;
    if (pos >= list.length) pause();
    updateMapDay();
  };
  playing = setInterval(step, 2000);
  updatePlayButton();
  step();
}
const weatherCache = new Map();
const weatherKey = (d) => `${d.lat},${d.lng},${d.date}`;
function cachedWeather(d) {
  const key = weatherKey(d), entry = weatherCache.get(key);
  if (entry && Date.now() < entry.expires) return entry.html;
  weatherCache.delete(key);
  return "按当天城市坐标向 Open-Meteo 查询";
}
async function weather() {
  const d = here(), key = weatherKey(d);
  if (!located(d)) return toast("请编辑城市，填写坐标");
  const update = (html) => {
    if (page === 0 && trip() && weatherKey(here()) === key && $("#weather"))
      $("#weather").innerHTML = html;
  };
  update("正在查询…");
  try {
    const query = new URLSearchParams({
      latitude: d.lat,
      longitude: d.lng,
      daily:
        "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      timezone: "auto",
      forecast_days: 16,
    });
    const r = await fetch("https://api.open-meteo.com/v1/forecast?" + query, {
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error();
    const { daily } = await r.json(),
      n = daily.time.indexOf(d.date);
    const html =
      esc(n < 0
        ? "所选日期不在未来 16 天预报范围内"
        : `${daily.temperature_2m_min[n] ?? "—"} – ${daily.temperature_2m_max[n] ?? "—"} °C · 降水概率 ${daily.precipitation_probability_max[n] ?? "—"}%`) +
      '<br><a href="https://open-meteo.com/" target="_blank" rel="noopener">天气数据来自 Open-Meteo</a>';
    weatherCache.set(key, { html, expires: Date.now() + 30 * 60_000 });
    update(html);
  } catch {
    update("天气服务暂不可用，请稍后再试");
  }
}
function download(name, body, type) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(new Blob([body], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function calendar() {
  const t = trip();
  if (!t.events.length) return toast("请先添加安排");
  const stamp = (d) =>
    new Date(d).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const text = (s) =>
    s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[;,]/g, "\\$&");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Roam//Travel//ZH",
  ];
  for (const e of t.events) {
    const d = t.days[e.day],
      start = Date.parse(d.date + "T" + e.time + ":00Z") - 3600000 * d.offset;
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + e.id + "@roam.local",
      "DTSTAMP:" + stamp(Date.now()),
      "DTSTART:" + stamp(start),
      "DTEND:" + stamp(start + 3600000),
      "SUMMARY:" + text(e.title),
      "DESCRIPTION:" + text(e.note || ""),
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + text(e.title),
      "END:VALARM",
      "END:VEVENT",
    );
  }
  download(
    "Roam.ics",
    lines.concat("END:VCALENDAR", "").join("\r\n"),
    "text/calendar;charset=utf-8",
  );
}
const field = (key, label, v = "", spec = "") =>
  `<label>${label}<input name="${key}" value="${esc(v)}" ${spec} required></label>`;
const select = (key, label, items, val) =>
  `<label>${label}<select name="${key}">${items.map(([k, v]) => `<option value="${esc(k)}" ${k == val ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
const pickDay = (v) =>
  select(
    "day",
    "日期",
    trip().days.map((d, i) => [i, fmt(d.date) + " · " + d.city]),
    v ?? day,
  );
function form(title, body, fn, remove = "") {
  show(
    title,
    `<form id="form">${body}<footer>${remove ? btn(remove, "删除", "danger") : ""}<button class="primary" type="submit">${ic("check")}保存</button></footer></form>`,
  );
  $("#form").onsubmit = async (e) => {
    e.preventDefault();
    const submit = e.target.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      toast(err.message);
    } finally {
      submit.disabled = false;
    }
  };
}
function modify(fn, which = day) {
  const next = structuredClone(trips);
  fn(next[index]);
  return save(next, index, which);
}
function item(kind, key, values) {
  return modify((t) => {
    const entry = t[kind].find((a) => a.id === key);
    values.day = Number(values.day);
    if (entry) Object.assign(entry, values);
    else t[kind].push({ ...values, id: id() });
  }, Number(values.day));
}
function newJourney() {
  form(
    "新建旅程",
    field(
      "name",
      "旅程名称",
      "",
      'maxlength="50" placeholder="例如，海岛假期"',
    ) +
      field("date", "出发日期", iso(Date.now()), 'type="date"') +
      field("days", "旅行天数", 5, 'type="number" min="1" max="366"') +
      field("city", "首站城市", "", 'list="cities"') +
      cityList(),
    (v) => {
      const t = newTrip(v.name, v.date, Array(Number(v.days)).fill(v.city));
      page = 0;
      return save([t, ...trips], 0, 0);
    },
  );
}
const cityList = () =>
  '<datalist id="cities">' +
  Object.keys(cities)
    .map((c) => '<option value="' + c + '"></option>')
    .join("") +
  "</datalist>";
function editTrip() {
  const t = trip();
  form(
    "编辑旅程",
    field("name", "旅程名称", t.name, 'maxlength="50"') +
      field("date", "出发日期", t.days[0].date, 'type="date"') +
      field(
        "days",
        "旅行天数",
        t.days.length,
        'type="number" min="1" max="366"',
      ) +
      '<p class="muted">调整出发日期会整体平移行程。</p>',
    async (v) => {
      const n = Number(v.days);
      if ([...t.events, ...t.costs, ...t.docs].some((a) => a.day >= n))
        throw Error("请先移走末尾日期的安排、账目或附件");
      if (n < t.days.length &&
          !(await confirmChange("移除末尾的城市和日期？", "确认移除")))
        return;
      return modify(
        (o) => {
          o.name = v.name;
          o.days = Array.from({ length: n }, (_, i) => ({
            ...(o.days[i] || { ...o.days.at(-1), visited: false }),
            date: dateAt(v.date, i),
          }));
        },
        Math.min(day, n - 1),
      );
    },
    "deleteTrip",
  );
}
function cityForm() {
  const d = here();
  form(
    "城市与时区",
    field("city", "城市", d.city, 'list="cities" maxlength="48"') +
      cityList() +
      `<div class="pair">${field("lat", "纬度", d.lat, 'type="number" step="any" min="-85" max="85"').replace(" required", "")}${field("lng", "经度", d.lng, 'type="number" step="any" min="-180" max="180"').replace(" required", "")}</div>` +
      field(
        "offset",
        "当地 UTC 时差（小时）",
        d.offset,
        'type="number" step=".25" min="-12" max="14"',
      ) +
      select(
        "end",
        "应用至",
        trip()
          .days.map((a, i) => [i, a.date])
          .slice(day),
        day,
      ),
    (v) =>
      modify((t) => {
        for (let i = day; i <= Number(v.end); i++)
          Object.assign(t.days[i], {
            city: v.city,
            lat: v.lat,
            lng: v.lng,
            offset: Number(v.offset),
            visited: t.days[i].city === v.city && t.days[i].visited,
          });
      }),
  );
  const f = $("#form");
  f.elements.city.oninput = () => {
    const [lat, lng, zone] = cities[f.elements.city.value] || ["", "", 8];
    f.elements.lat.value = lat;
    f.elements.lng.value = lng;
    f.elements.offset.value = zone;
  };
}
function eventForm(key) {
  const a = trip().events.find((o) => o.id === key) || {};
  const opts = (x) => x.map((v) => [v, v]);
  form(
    key ? "编辑安排" : "添加安排",
    field(
      "title",
      "安排",
      a.title,
      'maxlength="100" placeholder="例如，乘车去车站"',
    ) +
      pickDay(a.day) +
      `<div class="pair">${field("time", "当天城市当地时间", a.time || "09:00", 'type="time"')}${select("type", "分类", opts(Object.keys(types)), a.type)}</div>` +
      select(
        "status",
        "状态",
        opts(["计划中", "待确认", "已确认", "已完成"]),
        a.status,
      ) +
      `<label>地点或备注<textarea name="note" maxlength="2000">${esc(a.note)}</textarea></label>`,
    (v) => item("events", key, v),
    key ? "del:events:" + key : "",
  );
}
function costForm(key) {
  const c = trip().costs.find((o) => o.id === key) || {};
  form(
    "旅行支出",
    field("title", "用途", c.title, 'maxlength="100"') +
      pickDay(c.day) +
      `<div class="pair">${field("amount", "金额", c.amount, 'type="number" min=".01" max="100000000000" step="any"')}${select(
        "currency",
        "币种",
        Object.keys(rates).map((s) => [s, s]),
        c.currency,
      )}</div>` +
      field(
        "rate",
        "每单位折合人民币",
        c.rate ?? 1,
        'type="number" min=".00000001" step="any" max="10000"',
      ) +
      '<p class="muted">预填汇率仅供示例，请按实际成交价填写。</p>',
    (v) =>
      item("costs", key, {
        ...v,
        amount: Number(v.amount),
        rate: v.currency === "CNY" ? 1 : Number(v.rate),
      }),
    key ? "del:costs:" + key : "",
  );
  const f = $("#form");
  f.elements.rate.readOnly = f.currency.value === "CNY";
  f.currency.onchange = () => {
    f.elements.rate.value = rates[f.currency.value];
    f.elements.rate.readOnly = f.currency.value === "CNY";
  };
}
function upload(photo) {
  if (demo || readonly) return toast("上传附件需要登录在线服务器版");
  form(
    photo ? "添加照片" : "添加票据",
    field("title", "名称", "", 'maxlength="90"') +
      pickDay() +
      field(
        "upload",
        "文件 · 最大 10 MB",
        "",
        `type="file" accept="image/png,image/jpeg,image/webp${photo ? "" : ",application/pdf"}"`,
      ),
    async (v) => {
      const { upload, ...data } = v;
      if (upload.size > 10485760) throw Error("文件超过 10 MB");
      if (photo && !upload.type.startsWith("image/")) throw Error("请选择图片");
      const result = await api("files", "POST", upload);
      await item("docs", null, { ...data, ...result, photo });
    },
  );
}
function downloadName(title, mime) {
  const ext = ({
    "application/pdf": "pdf", "image/jpeg": "jpg",
    "image/png": "png", "image/webp": "webp",
  })[mime] || "bin";
  const name = String(title ?? "").replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, "_")
    .trim().replace(/[. ]+$/, "") || "Roam";
  if (name.toLowerCase().endsWith("." + ext) || (ext === "jpg" && /\.jpeg$/i.test(name)))
    return name;
  return name + "." + ext;
}
function view(key) {
  const d = trip().docs.find((a) => a.id === key),
    url = "/api/files/" + d.file;
  show(
    d.title,
    (d.mime.startsWith("image")
      ? `<img class="full" src="${url}" alt="">`
      : "") +
      `<footer>${btn("del:docs:" + key, "删除", "danger")}<a class="primary" download="${esc(downloadName(d.title, d.mime))}" href="${url}">下载原件</a></footer>`,
  );
}

function settings() {
  show(
    "偏好与数据",
    `<div class="menu">${trip() ? btn("calendar", ic("cal") + "导出日历 · 提前 30 分钟提醒") + btn("export", ic("bag") + "导出本次行程与账目（不含附件）") : ""}
 ${btn("import", ic("plus") + "导入行程 JSON")}
 ${btn("theme", ic("sun") + "切换深浅模式")}
 ${demo ? "" : btn("cache", ic("map") + (localStorage.offline === "yes" ? "清除离线行程" : "在本机保存离线行程")) + '<p class="muted">离线副本为明文，仅包含行程及备注。请只在个人设备开启，退出登录时清除。</p>' + '<p><a class="link" href="/api/roam-journal" target="_blank" rel="noopener noreferrer">行程相册 · 添加照片与放映</a></p>' + btn("logout", "退出登录", "danger")}</div>`,
  );
}
function importForm() {
  form(
    "导入旅程",
    field("json", "Roam 行程文件", "", 'type="file" accept=".json"') +
      '<p class="muted">将作为新旅程添加，不覆盖原数据。请仅导入可信文件。</p>',
    async (v) => {
      if (v.json.size > 3000000) throw Error("文件过大");
      const o = JSON.parse(await v.json.text());
      const str = (x) => String(x ?? "").slice(0, 2000);
      if (!o.name || !(o.days?.length > 0 && o.days.length <= 366))
        throw Error("请检查行程格式");
      const t = newTrip(
        str(o.name),
        o.days[0].date,
        o.days.map((d) => str(d.city)),
      );
      t.sample = !!o.sample;
      t.days.forEach((d, i) => {
        const a = o.days[i];
        if (a.date !== d.date) throw Error("日期必须连续");
        if (located(a)) {
          d.lat = Number(a.lat);
          d.lng = Number(a.lng);
        }
        if (Math.abs(a.offset) <= 14) d.offset = Number(a.offset);
        d.visited = !!a.visited;
      });
      const num = (e) => {
        if (!Number.isInteger(e.day) || !t.days[e.day])
          throw Error("行程日期超出范围");
        return e.day;
      };
      for (const e of o.events || []) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))
          throw Error("请检查时间格式");
        t.events.push({
          id: id(),
          day: num(e),
          title: str(e.title),
          time: e.time,
          type: Object.hasOwn(types, e.type) ? e.type : "其他",
          status: str(e.status || "计划中"),
          note: str(e.note),
        });
      }
      for (const c of o.costs || []) {
        if (!(
          Number(c.amount) > 0 &&
          Number(c.rate) > 0 &&
          isFinite(c.rate * c.amount)
        ))
          throw Error("请检查账目");
        t.costs.push({
          id: id(),
          day: num(c),
          title: str(c.title),
          amount: Number(c.amount),
          rate: Number(c.rate),
          currency: str(c.currency),
        });
      }
      page = 0;
      await save([t, ...trips], 0, 0);
    },
  );
}
async function action(s) {
  const [a, b, k] = s.split(":"),
    n = Number(b);
  if (a !== "play" && playing) pause();
  switch (a) {
    case "close":
      return modal.close();
    case "settings":
      return settings();
    case "theme":
      document.documentElement.classList.toggle("dark");
      localStorage.roamTheme = document.documentElement.className;
      return;
    case "cache":
      if (localStorage.offline === "yes") {
        localStorage.removeItem("roamOffline");
        localStorage.removeItem("offline");
      } else {
        localStorage.offline = "yes";
        snapshot();
      }
      settings();
      return;
    case "logout":
      weatherCache.clear();
      localStorage.removeItem("roamOffline");
      localStorage.removeItem("offline");
      localStorage.removeItem("roamSelected");
      await api("logout", "POST");
      trips = [];
      modal.close();
      login();
      return;
    case "trips":
      return show(
        "我的旅程",
        `<div class="menu">${trips.map((t, i) => btn("choose:" + i, (i === index ? ic("check") : "") + esc(t.name) + (t.sample ? " · 示例" : ""))).join("")}${btn("new", ic("plus") + "新建旅程")}${btn("import", "导入行程")}</div>`,
      );
    case "sample":
      return save([sample()], 0, 0);
    case "choose":
      index = n;
      day = current(trip());
      page = 0;
      zoom = 0;
      modal.close();
      break;
    case "new":
      return newJourney();
    case "rename":
      return editTrip();
    case "deleteTrip":
      if (await confirmChange("永久删除整个旅程和关联的账目、附件？")) {
        page = 0;
        return save(
          trips.filter((_, i) => i !== index),
          0,
          0,
        );
      }
      return;
    case "tab":
      page = n;
      zoom = 0;
      window.scrollTo(0, 0);
      break;
    case "prev":
    case "next":
      $(".days").scrollBy({
        left: (a === "prev" ? -1 : 1) * $(".days").clientWidth * 0.8,
        behavior: "smooth",
      });
      return;
    case "day":
      day = n;
      break;
    case "stop":
      day = n;
      if (page === 1) return updateMapDay();
      if (page === 0) $(".rail").scrollIntoView();
      break;
    case "point":
      day = n;
      return updateMapDay();
    case "city":
      return cityForm();
    case "event":
      return eventForm(b);
    case "cost":
      return costForm(b);
    case "visited":
      if (!here().visited && here().date > today(here()))
        return toast("未来的日期还不能标记到访");
      return modify((t) => (t.days[day].visited = !t.days[day].visited));
    case "photo":
    case "doc":
      return upload(a === "photo");
    case "view":
      return view(b);
    case "del":
      if (await confirmChange("删除这条记录？"))
        return modify((t) => (t[b] = t[b].filter((x) => x.id !== k)));
      return;
    case "play":
      return play();
    case "tiles":
      tiles = !tiles;
      break;
    case "zoomin":
      zoom = Math.min(15, zoom + 1);
      break;
    case "zoomout":
      zoom = Math.max(-9, zoom - 1);
      break;
    case "fit":
      zoom = 0;
      break;
    case "weather":
      return weather();
    case "calendar":
      return calendar();
    case "export":
      return download(
        "Roam.json",
        JSON.stringify({ ...trip(), docs: [] }, null, 2),
        "application/json",
      );
    case "import":
      return importForm();
  }
  render(a);
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el) action(el.dataset.act).catch((err) => toast(err.message));
});
document.documentElement.className = localStorage.roamTheme || "";
if (!demo && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
boot();
