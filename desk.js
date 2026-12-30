// 研究の現在地。このファイルは公開の場所に置くので、研究の内容・リポジトリ名・鍵を書かない。
// テーマの名前などは、非公開リポジトリの management/research_desk/config.json から読む。
const $ = (s) => document.getElementById(s),
  pop = $("pop"),
  res = $("res");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pill = (s, cls = "") => '<span class="pill ' + cls + '">' + s + "</span>",
  tag = (s) => "<span class=tag>" + s + "</span>",
  chip = (id) =>
    `<button class=mini data-action="paper" data-key="${id}">${id}</button>`;
function head(h, b = "", f = "") {
  return `<div class=head><h2>${h}</h2>${b ? `<button data-action="${f}">${b} →</button>` : ""}</div>`;
}
const grp = (x) => "P-" + x;
let D, T, R, C, W, N, S, H, F, cfg, revision;
const CONFIG = "management/research_desk/config.json";
const COMMON = [
  "research/objectives.md",
  "management/tasks.md",
  "writing/citation_map.md",
  "Reports/literature/文献リスト.md",
  "writing/dissertation/README.md",
];
const NOTES = "Reports/literature/",
  notePath = (name) => NOTES + name + ".md",
  SLIDES = "writing/presentations/literature_audio/",
  slidePath = (name) => SLIDES + name + ".html";
const statusPath = (v) => "themes/" + v.dir + "/STATUS.md",
  outlinePath = (x) => "writing/papers/P-" + x + "/outline.md",
  manuscriptPath = (x) => "writing/papers/P-" + x + "/manuscript.md",
  historyPath = (x) => "writing/papers/P-" + x + "/history.md",
  THESIS = "writing/dissertation/",
  PLAN = "博論構成案.md";
const filesFor = (config) => [
  ...COMMON,
  ...Object.entries(config.themes).flatMap(([x, v]) => [
    statusPath(v),
    outlinePath(x),
  ]),
];
// 書式の乱れは、その場所だけに印を付けて残りを表示する。
function parse(filesText, config, paths = []) {
  // 「年_著者_….md」のように、決まったフォルダと名前のものだけを拾う。
  const names = (dir, ext) =>
    paths
      .filter((p) => p.startsWith(dir) && p.endsWith(ext))
      .map((p) => p.slice(dir.length, -ext.length))
      .filter((n) => /^\d{4}_[^/]+$/.test(n));
  const noteNames = names(NOTES, ".md"),
    slideNames = names(SLIDES, ".html");
  const [goals, tasks, cites, refs, thesis] = COMMON.map((path) => filesText[path] || "");
  const warnings = [];
  const d = {},
    t = {},
    r = {},
    c = [];
  const ids = (s) => [...new Set(s.match(/\b[A-Z]-\d+\b/g) || [])];
  const table = (s) =>
    s
      .trim()
      .slice(1, -1)
      .split("|")
      .map((x) =>
        x.trim().replaceAll("**", "").replaceAll(String.fromCharCode(96), ""),
      );
  const need = (v, name, fallback, list = warnings) => {
    if (v?.length) return v;
    list.push(name + "を読み取れません");
    return fallback;
  };
  for (const m of refs.matchAll(
    /^### ([A-Z]-\d+)\. (.+)\n([\s\S]*?)(?=^##|(?![\s\S]))/gm,
  )) {
    const [, id, h, b] = m;
    if (r[id]) {
      warnings.push("文献リストに " + id + " が2つあります(先のものを表示)");
      continue;
    }
    const parts = h.split(" — ");
    const clean = (s) => s.replace(/★+.*/, "").trim();
    r[id] = {
      id,
      name: clean(parts[0]),
      desc: clean(parts.at(-1)),
      title: b.match(/^- [*]{2}タイトル.*?[*]{2}[:：] *(.*)/m)?.[1] || "",
      state: b.match(/^- [*]{2}状態[*]{2}[:：] *(.*)/m)?.[1] || "状態未記入",
      line: refs.slice(0, m.index).split("\n").length,
      note:
        b
          .match(/^- [*]{2}個別メモ[*]{2}[:：] *\[\[([^\]|#]+)/m)?.[1]
          .split("/")
          .pop()
          .replace(/\.md$/, "") || "",
    };
    if (r[id].note && !noteNames.includes(r[id].note)) {
      warnings.push(id + " の精読メモ " + r[id].note + " が見つかりません");
      r[id].note = "";
    }
    // 文献リストに書かれたスライド、なければ精読メモと同じ名前で始まるもの。
    r[id].slide =
      slideNames.find((s) => b.includes(s + ".html")) ||
      slideNames.find((s) => r[id].note.startsWith(s)) ||
      "";
  }
  need(Object.keys(r), "文献リスト");
  let chapter = "";
  for (const [index, line] of cites.split("\n").entries()) {
    if (line.startsWith("## "))
      chapter = line.match(/^## 第(\d+)章/)?.[1] || "";
    if (!line.startsWith("|") || !line.trimEnd().endsWith("|")) continue;
    let [q, refs, st, note] = table(line);
    if (q === "主張" || /^[-:]/.test(q)) continue;
    if (!chapter && note === undefined && /^[0-9、]+$/.test(refs)) {
      const prev = c.find((v) => v.q === q && !v.ids.length);
      if (prev) {
        prev.ch = refs;
        prev.note += "　" + st;
        continue;
      }
      c.push({
        q,
        ch: refs,
        st: "要探索",
        refs: "候補未登録",
        note: st,
        line: index + 1,
        ids: [],
      });
    } else if (chapter && note !== undefined) {
      const keys = ids(refs);
      for (const id of keys)
        if (!r[id])
          r[id] = {
            id,
            name: id,
            desc: "文献台帳に未登録",
            title: "",
            state: "要確認",
          };
      c.push({ q, ch: chapter, st, refs, note, line: index + 1, ids: keys });
    }
  }
  need(c, "引用マップ");
  for (const [index, line] of tasks.split("\n").entries()) {
    const m = line.match(/^- \[ \] T-(\d+) \[(.)\] (.+)/);
    if (!m) continue;
    const [, num, pr, body] = m;
    const title = body.split(/ — |。|\(期限/)[0];
    t[+num] = {
      id: "T-" + num,
      pr,
      body,
      title: title.length > 35 ? title.slice(0, 34) + "…" : title,
      line: index + 1,
      due: body.match(/期限: *(\d{4}-\d\d-\d\d)/)?.[1] || "",
    };
  }
  if (!Object.keys(t).length && !/^- \[[xX]\] T-\d+/m.test(tasks))
    warnings.push("タスクを読み取れません");
  for (const [x, v] of Object.entries(config.themes)) {
    const { chapter: ch, name, picks = [] } = v,
      errors = [];
    const path = statusPath(v),
      b = filesText[path] || "",
      out = filesText[outlinePath(x)] || "";
    const obj = (
      goals.split(new RegExp("^## P-" + x + "\\s*$", "m"))[1] || ""
    ).split(/^## /m)[0];
    // 値が空のときに次の行を読まないよう、改行をまたがない。
    const purpose = need(
      obj.match(/^- [*]{2}目的[*]{2}:[ \t]*(.+)/m)?.[1]?.trim(),
      "目的(objectives.md)",
      "(読み取れません)",
      errors,
    );
    const status =
      obj.match(/^- [*]{2}状態[*]{2}: *(.+)/m)?.[1] || "状態未確認";
    const role = obj.match(/^- [*]{2}博論での役割[*]{2}.*?: *(.+)/m)?.[1] || "";
    const section = (h) =>
      (b.split(new RegExp("^#{2,3} " + h + ".*$", "m"))[1] || "")
        .split(/^##/m)[0]
        .trim()
        .split("\n")
        .filter((a) => a.trim())
        .map((a) => a.replace(/^(?:\d+\.|-) /, ""));
    const todo = section("短期"),
      mid = section("中期"),
      long = section("長期"),
      judge = section("次の判断"),
      now = section("現状");
    const plan = [...todo, ...mid, ...long, ...judge].join("\n");
    const keys = [
      ...new Set(
        [...plan.matchAll(/T-(\d+)/g)]
          .map((m) => +m[1])
          .filter((i) => t[i])
          .concat(
            Object.keys(t)
              .filter((i) =>
                t[i].body.match(new RegExp("P-" + x + "(?![A-Z0-9])")),
              )
              .map(Number),
          ),
      ),
    ];
    const reading = keys
      .filter((i) => /文献|読書|読む/.test(t[i].body))
      .flatMap((i) => ids(t[i].body).filter((id) => r[id]));
    const chapterIDs = c
      .filter((v) => v.ch.split("、").includes(ch))
      .flatMap((v) => v.ids);
    const candidates = [
      ...new Set([
        ...reading,
        ...picks.filter((id) => chapterIDs.includes(id)),
        ...chapterIDs,
      ]),
    ];
    // 関連する文献のうち、精読メモがあるもの。1つのメモに複数の文献があれば1件と数える。
    const read = [
      ...new Set(
        [...candidates, ...picks].map((id) => r[id]?.note).filter(Boolean),
      ),
    ];
    const ev = out
      .split("\n")
      .filter((l) => l.startsWith("|"))
      .map(table)
      .filter(
        (row) =>
          row.length === 3 && row[0] !== "示すこと" && !/^[-:]/.test(row[0]),
      )
      .map((row) => row.map(unlink));
    const stage = need(
      b.match(/^stage: "?([^"\n]+)/m)?.[1],
      "段階(STATUS.md)",
      "段階不明",
      errors,
    );
    need(now, "現状(STATUS.md)", [], errors);
    need(todo, "次にやること(STATUS.md)", [], errors);
    d[x] = {
      name,
      short: v.short || name,
      ch,
      stage,
      path,
      purpose,
      status,
      role,
      now,
      todo,
      mid,
      long,
      judge,
      log: section("これまでの過程"),
      block: unlink(section("いちばんの障害")[0] || "記録なし"),
      tasks: keys,
      ev: need(ev, "成立条件(outline.md)", [["(読み取れません)", "", "不明"]], errors),
      errors,
      candidates,
      reading,
      read,
    };
  }
  const chapters = [
    ...thesis.matchAll(/^- \[(第(\d+)章[^\]]*)\]\((chapters\/[^)]+)\)/gm),
  ].map(([, title, n, p]) => ({
    title,
    n,
    path: THESIS + p,
    notes: paths.filter((v) =>
      v.startsWith(THESIS + "notes/" + n.padStart(2, "0") + "_"),
    ),
  }));
  need(chapters, "博論の章の一覧");
  return [d, t, r, c, warnings, noteNames, slideNames, chapters, new Set(paths)];
}
let k = "",
  historyStack = [],
  view;
const claimSet = (x) => C.filter((v) => v.ch.split("、").includes(D[x].ch));
const papers = (x) => D[x].candidates;
const matches = (id) => C.filter((v) => v.ids.includes(id));
const shortState = (a) =>
  a.state.match(/^(読書中|未読|読了|Zotero済|部分参照)/)?.[0] || "要確認";
const statePill = (a) =>
  pill(
    shortState(a),
    shortState(a) == "未読"
      ? "amber"
      : shortState(a) == "読書中"
        ? "blue"
        : "gray",
  );
const link = (label, p, n) =>
  '<a target="_blank" rel="noopener" href="https://github.com/' +
  esc(store("repo")) +
  "/blob/" +
  revision +
  "/" +
  encodeURI(p) +
  (n ? "#L" + n : "") +
  '">' +
  esc(label) +
  " ↗</a>";
// 1行の抜粋では、Markdown のリンクは文字だけを出す。
const unlink = (s) => s.replace(/\[([^\[\]]+)\]\([^()\s]+\)/g, "$1");
const importance = (a) =>
  a.status.startsWith("承認") ? "目的承認済" : "目的案・確認待ち";
function taskRow(i) {
  const a = T[i];
  return a
    ? `<button class=task data-action="taskDetail" data-key="${Number(i)}"><span class=mono>${a.id}</span><span class=fill>${esc(a.title)}</span>${a.due ? pill(a.due.slice(5).replace("-", "/"), "amber") : ""}</button>`
    : "";
}
// 成立条件の状態。outline.md の言葉は「まだ」「一部」「そろった」。ほかの言葉はそのまま出し、そろったとは数えない。
const evState = (s) =>
  /^そろった/.test(s) ? "done" : s.startsWith("一部") ? "part" : "todo";
const evPill = (s) =>
  pill(esc(s), { done: "", part: "blue", todo: "gray" }[evState(s)]);
function progress(a) {
  const n = (key) => a.ev.filter((row) => evState(row[2]) === key).length;
  return `<div class="panel evs">${head("論文の成立まで", "くわしく", "evidence")}
 <div class=meter role=img aria-label="そろった ${n("done")}、一部 ${n("part")}、まだ ${n("todo")}">${a.ev.map((row) => `<i class=${evState(row[2])}></i>`).join("")}</div>
 <div class="compact muted count">示すこと ${a.ev.length} 件　そろった ${n("done")}・一部 ${n("part")}・まだ ${n("todo")}</div>
 ${a.ev.map(([q, e, s]) => `<div class="ev row bet"><div class=fill><b>${esc(q)}</b><small>${esc(e)}</small></div>${evPill(s)}</div>`).join("")}<div class="pad todraft">${F.has(manuscriptPath(k)) ? `<button class=link data-action="doc" data-key="${manuscriptPath(k)}">原稿案を読む →</button>` : "<span class=small>投稿論文の原稿はまだありません</span>"}</div></div>`;
}
// 読書タスクの文献、設定の文献、章の引用マップの順。読み終えたものは出さない。
function nextBooks(a) {
  const list = a.candidates.filter((id) => shortState(R[id]) !== "読了");
  return `<div class="panel books">${head("次に読む文献", "すべて " + a.candidates.length + " 件", "related")}${
    list
      .slice(0, 3)
      .map((id) => {
        const b = R[id];
        return `<div class=nextbook><button class=open data-action="paper" data-key="${id}"><span class="row bet"><b>${esc(b.name)}</b>${statePill(b)}</span><span>${esc(b.desc)}</span></button><div class=chips>${tag(id)}${a.reading.includes(id) ? pill("読書タスク", "amber") : ""}${b.note ? `<button class=mini data-action="note" data-key="${esc(b.note)}">精読メモ</button>` : ""}${b.slide ? `<button class=mini data-action="slide" data-key="${esc(b.slide)}">▶ スライド</button>` : ""}</div></div>`;
      })
      .join("") || "<div class=pad>読む候補は登録されていません。</div>"
  }</div>`;
}
function select(x) {
  k = x;
  render();
  // スマホでは切り替えの帯が上に固定されるので、下まで読んでいたら内容の先頭へ戻す。
  const top = $("app").getBoundingClientRect().top + scrollY;
  if (scrollY > top) scrollTo(0, top);
}
// 関連研究の歴史があるテーマは、そのテーマの地図を開く。地図の場所は非公開の config.json から読む。claude.ai 以外の場所は開かない。
function mapLink() {
  const { label, url } = cfg.map || {};
  return label && /^https:\/\/claude\.ai\/artifact\/[\w-]+$/.test(url)
    ? `<a class="link readlink maplink" target="_blank" rel="noopener noreferrer" href="${esc(url)}${F.has(historyPath(k)) ? "#t-" + k : ""}">${F.has(historyPath(k)) ? "P-" + k + " の" : ""}${esc(label)} ↗</a>`
    : "";
}
function render() {
  $("tcount").textContent = "タスク " + Object.keys(T).length;

  const a = D[k],
    pin = cfg.pinnedTask;
  const plain = (s) => esc(unlink(s.replace(/\(\[\[.*?\]\]\)/g, "").replaceAll("**", "")));
  const logs = a.log
    .slice(-2)
    .reverse()
    .map(
      (l) =>
        `<div class=log><span class=mono>${esc(l.split(":")[0].slice(5, 10).replace("-", "/"))}</span><div>${plain(l.replace(/^.*?: /, ""))}</div></div>`,
    )
    .join("");
  const bad = [...W, ...a.errors.map((s) => "P-" + k + " の" + s)];
  $("app").innerHTML = `${bad.length ? `<div class="panel problem" role=alert><b>書式を読み取れない所があります。下の表示は一部が欠けています。</b>${bad.map((s) => "<div>" + esc(s) + "</div>").join("")}</div>` : ""}<div class=grid>
 <aside>${head("研究テーマ")}${Object.entries(D)
   .map(
     ([x, v]) =>
       `<button aria-pressed="${k == x}" class="theme ${x == k ? "active" : ""}" data-action="select" data-key="${x}"><span class="row bet">${tag("P-" + x)}<span class=mono>第${v.ch}章</span></span><b class=long>${esc(v.name)}</b><b class=short>${esc(v.short)}</b><small>${esc(v.stage)}</small><small class=cut>${v.errors.length ? "⚠ 読み取れない所があります" : esc(v.block)}</small></button>`,
   )
   .join("")}
 <div class=sour>${pin && T[pin.id] ? `<button class=link data-action="taskDetail" data-key="${Number(pin.id)}">${esc(pin.label)}　${T[pin.id].id}</button>` : ""}<button class=link data-action="drafts">原稿　論文・博論 →</button><button class=link data-action="notes">精読メモ・スライド　${N.length} 件 →</button><button class=link data-action="gap">文献を探す主張 →</button><button class=link data-action="orphan">引用先未登録の文献 →</button></div></aside>
 <div class="panel purpose"><div class="row bet"><h1>P-${k}　${esc(a.name)}</h1>${pill(importance(a))}<button class="link tostatus" data-action="status">現状と計画 →</button></div><p>${esc(a.purpose)}</p><div class="row block">${pill("障害", "amber")}<div class=fill>${esc(a.block)}</div><button class=link data-action="status">現状と計画 →</button></div><button class="link readlink" data-action="notes" data-key="${k}">P-${k} に関連する精読済みの論文　${a.read.length} 件 →</button>${F.has(historyPath(k)) ? `<button class="link readlink histlink" data-action="doc" data-key="${historyPath(k)}">P-${k} の関連研究の歴史 →</button>` : ""}${mapLink()}</div>
 <div class=stack>${progress(a)}${nextBooks(a)}</div>
 <div class=stack>
 <div class="panel nextwork">${head("次の作業", "計画を開く", "status")}${a.todo
   .slice(0, 4)
   .map((s) => {
     const taskIDs = [...s.matchAll(/T-(\d+)/g)]
       .map((m) => +m[1])
       .filter((i) => T[i]);
     return `<div class="plan record">${plain(s.replace(/\(T-\d+[^)]*\)/g, ""))}${taskIDs.length ? "<div class=chips>" + taskIDs.map((i) => `<button class=mini data-action="taskDetail" data-key="${i}">${T[i].id}${T[i].due ? "　" + T[i].due.slice(5).replace("-", "/") : ""}</button>`).join("") + "</div>" : ""}</div>`;
   })
   .join("")}</div>
 <div class=panel>${head("次の判断", "計画を開く", "status")}<div class=focus>${plain(a.judge[0] || "未記録")}</div></div>
 <div class=panel>${head("研究ログ", "経緯を開く", "logs")}${logs}</div>
 </div></div><footer><span>引用マップは確認前の案を含みます。引用時は原文と照合してください。</span><span>文献台帳 ${Object.values(R).filter((a) => a.line).length} 件　·　未完了タスク ${Object.keys(T).length} 件</span></footer>`;
}
function paper(id) {
  const a = R[id],
    cs = matches(id);
  show(
    id + "　書誌と関連主張",
    `<h2>${esc(a.name)}</h2><p>${esc(a.desc)}</p><p class=muted>${esc(a.title)}</p><div class=focus><b>台帳の状態</b><p>${esc(a.state)}</p>${a.line ? link("文献台帳を見る", "Reports/literature/文献リスト.md", a.line) : ""}</div>
 ${noteButton(a.note)}${slideButton(a.slide)}
 <h3>引用マップの関連主張　${cs.length} 件</h3>${cs.map(claimResult).join("") || "<p>この ID の引用先は未登録です。</p>"}<h3>この ID がある未完了の作業</h3>${
   Object.keys(T)
     .filter((i) => (T[i].body.match(/\b[A-Z]-\d+\b/g) || []).includes(id))
     .map(taskRow)
     .join("") || "なし"
 }`,
    () => paper(id),
    ["Reports/literature/文献リスト.md", a.line],
  );
}
function sources() {
  show(
    "使い方と出典",
    `<p>文献を選ぶと、書誌と全章の関連主張を表示します。主張を選ぶと引用候補と確認状況を読めます。目的の承認と、各主張の検証は別に扱います。</p>
 <h3>収録範囲</h3><p>目的は正本の記述、作業とログはテーマ別 STATUS の抜粋です。関連文献は対応章の引用マップに、テーマの読書タスクで指定された文献を加えています。「次に読む文献」は、読み終えたものを除いた最初の3件で、読書タスク、設定、引用マップの順に選びます。「論文の成立まで」は outline.md の表の状態をそのまま数えたものです。関連は引用の確定を意味しません。</p>
 <h3>自動更新</h3><p>この画面を開いたとき、表示に戻ったとき、表示中の5分ごとに GitHub の main を確認します。詳細を読んでいる間の変更は、詳細を閉じると反映されます。未送信の変更や他のブランチは含みません。</p>
<h3>表示中の資料</h3><p>GitHub main · ${revision.slice(0, 7)}　リンク先は表示中の版に固定しています。</p>
 ${filesFor(cfg).map((p) => "<p>" + link(p, p) + "</p>").join("")}
 <h3>この端末の設定</h3><p>GitHub の鍵はこの端末のブラウザーだけに保存しています。端末を手放すときは消し、GitHub でも鍵を無効にしてください。</p><button class=action data-action="forget">この端末から鍵を消す</button>`,
    sources,
  );
}
// スマホの下のタブ。開いている画面(dialog)の外は押せなくなるので、同じタブを画面の中にも置く。
const TABS = {
  home: ["ホーム", "M3 11 12 4l9 7M6 9.5V20h12V9.5"],
  drafts: ["原稿", "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"],
  library: ["文献・主張", "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5 21 21"],
  notes: ["精読メモ", "M5 4h14v16H5zM8.5 9h7M8.5 13h7"],
  tasks: ["タスク", "M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6.5h9M11 12.5h9M11 18.5h9"],
};
$("title").insertAdjacentHTML(
  "afterend",
  '<button class="action askbtn" id=ask data-action="ask">相談</button>',
);
let tab = "home",
  tabState = {};
const tabBars = [document.body, pop].map((parent) => {
  const bar = document.createElement("div");
  bar.className = "tabbar";
  bar.setAttribute("role", "navigation");
  bar.hidden = true;
  parent.append(bar);
  return bar;
});
function drawTabs() {
  for (const bar of tabBars) {
    bar.hidden = !revision;
    bar.innerHTML = Object.entries(TABS)
      .map(
        ([key, [name, path]]) =>
          `<button data-action="openTab" data-key="${key}" ${key === tab ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${name}</button>`,
      )
      .join("");
  }
}
// ほかのタブへ移っても、戻れば読んでいた所から続ける。今のタブをもう一度押すと、そのタブの最初へ戻る。
function openTab(next) {
  const again = next === tab,
    old = tabState[next];
  if (tab !== "home" && pop.open)
    tabState[tab] = { view, y: pop.scrollTop, stack: historyStack.slice() };
  if (next === "home") {
    if (again && !pop.open) scrollTo({ top: 0, behavior: "smooth" });
    tab = next;
    pop.close();
    return drawTabs();
  }
  tab = next;
  const keep = !again && old;
  (keep ? old.view : actions[next])();
  historyStack = keep ? old.stack : [];
  $("back").hidden = !historyStack.length;
  pop.scrollTop = keep ? old.y : 0;
  drawTabs();
}
// 見ている所を添えて、Claude のクラウドの新しい会話を開く。鍵は渡さない。
// 送るのは本人が「開く」を押したときだけで、送信の前に Claude の画面で直せる。
let where = null,
  lastPick = { text: "", at: 0 };
document.addEventListener("selectionchange", () => {
  const s = getSelection(),
    text = s && res.contains(s.anchorNode) ? s.toString().trim() : "";
  // 押したときに選択が消える端末があるので、消えた直後までは覚えておく。
  if (text) lastPick = { text, at: Infinity };
  else if (lastPick.at === Infinity) lastPick.at = Date.now();
});
function ask() {
  const { title, path, line } = where || {},
    sha = revision.slice(0, 7),
    fresh = lastPick.text && Date.now() - lastPick.at < 1500,
    limit = 700,
    picked = fresh
      ? lastPick.text.slice(0, limit) + (lastPick.text.length > limit ? "…(以下略)" : "")
      : "";
  lastPick = { text: "", at: 0 };
  let question = "";
  const message = () =>
    [
      "研究のダッシュボードから相談します。CLAUDE.md と 現在地.md を読んでから答えてください。",
      `見ている所: ${title}${path ? `(${path}${line ? " の " + line + " 行目" : ""}、main ${sha})` : ""}`,
      picked && "選んだ部分:\n" + picked.replace(/^/gm, "> "),
      "聞きたいこと: " + question.trim(),
    ]
      .filter(Boolean)
      .join("\n\n");
  const draw = () => {
    show(
      "Claude に相談",
      `<div class=focus><small>見ている所</small><b>${esc(title)}</b></div>
 ${picked ? `<h3>選んだ部分</h3><blockquote class=picked-text>${esc(picked)}</blockquote>` : "<p class=small>文章の一部を長押しで選んでから「相談」を押すと、その部分も添えられます。</p>"}
 <h3>聞きたいこと</h3><textarea id=question rows=4 maxlength=500 aria-label="聞きたいこと">${esc(question)}</textarea>
 <div class="chips asks">${["分かりやすく説明して", "根拠は足りている?", "ここを直したい: "].map((s) => `<button class=mini data-action="askText" data-key="${s}">${s}</button>`).join("")}</div>
 <p><a id=askopen class="action read" target="_blank" rel="noopener noreferrer">Claude のクラウドで開く ↗</a><button class=action data-action="copyAsk" id=copyask>文をコピー</button></p>
 <p class=small>新しい会話が、この内容を入れた状態で開きます。送信は Claude の画面で押してください。前からある会話に続けたいときは、文をコピーして貼り付けてください。</p>`,
      draw,
    );
    const update = () => {
      question = $("question").value;
      $("askopen").href =
        "https://claude.ai/code/new?repo=" +
        encodeURIComponent(store("repo")) +
        "&q=" +
        encodeURIComponent(message());
    };
    $("question").oninput = update;
    update();
  };
  copyAsk = async () => {
    try {
      await navigator.clipboard.writeText(message());
      $("copyask").textContent = "コピーしました";
    } catch {
      $("copyask").textContent = "コピーできません";
    }
  };
  draw();
}
let copyAsk = () => {};
function askText(s) {
  const q = $("question");
  q.value = s;
  q.oninput();
  q.focus();
}
// place: 相談のときに添える場所 [ファイル, 行]
function show(title, html, reg, place = []) {
  if (pop.open) historyStack.push([view, pop.scrollTop]);
  else historyStack = [];
  view = reg;
  frame = null;
  const asking = title === "Claude に相談";
  if (!asking) where = { title, path: place[0], line: place[1] };
  $("ask").hidden = asking;
  pop.classList.remove("wide-note", "wide-slide");
  $("title").textContent = title;
  $("back").hidden = !historyStack.length;
  res.innerHTML = html;
  if (!pop.open) pop.showModal();
  pop.scrollTop = 0;
}
function goBack() {
  let [cb, y] = historyStack.pop();
  let tmp = historyStack.slice();
  cb();
  historyStack = tmp;
  $("back").hidden = !tmp.length;
  pop.scrollTop = y;
}
pop.addEventListener("click", (e) => {
  if (e.clientX < pop.getBoundingClientRect().left) pop.close();
});
function taskDetail(i) {
  const t = T[i];
  show(
    t.id + "　" + t.title,
    `<div class="row">${pill("優先度 " + t.pr)}${pill(t.due || "明示期限なし", "gray")}</div><h3>タスク台帳の記録</h3><div class=chips>${[
      ...new Set(t.body.match(/[A-Z]-[0-9]+/g) || []),
    ]
      .filter((id) => R[id])
      .map(chip)
      .join("")}</div>${t.body
      .split(/→ ?(?=20\d\d)/)
      .map((s) => "<p>" + esc(s) + "</p>")
      .join(
        "",
      )}<div class=hr>${link("tasks.md", "management/tasks.md", t.line)}</div>`,
    () => taskDetail(i),
    ["management/tasks.md", t.line],
  );
}
function allTasks() {
  show(
    "未完了タスク　" + Object.keys(T).length + " 件",
    "<small>期限のあるものを先に表示。各項目から台帳の記録を確認できます。</small>" +
      Object.keys(T)
        .sort((i, j) => (T[i].due || "z").localeCompare(T[j].due || "z"))
        .map((i) => taskRow(i))
        .join(""),
    allTasks,
    ["management/tasks.md"],
  );
}
function statusView(log = false) {
  let a = D[k],
    sections = [
      ["現状", a.now],
      ["短期", a.todo],
      ["中期", a.mid],
      ["長期", a.long],
      ["次の判断", a.judge],
      ["これまでの過程", [...a.log].reverse()],
    ];
  if (log) sections.unshift(sections.pop());
  show(
    grp(k) + "　" + D[k].name,
    link("STATUS.md", a.path) +
      "　" +
      link("詳細記録", a.path.replace("STATUS", "記録")) +
      (log
        ? ""
        : `<h3>目的　${pill(importance(a))}</h3><div class=focus><b>${esc(a.purpose)}</b><p class=small>${esc(a.status)}　${esc(a.role)}</p></div><h3>障害</h3><div class=record>${esc(a.block)}</div>`) +
      sections
        .map(
          ([h, l]) =>
            "<h3>" +
            h +
            "</h3>" +
            l.map((s) => "<div class=record>" + esc(unlink(s)) + "</div>").join(""),
        )
        .join(""),
    () => statusView(log),
    [a.path],
  );
}
function evidence() {
  show(
    grp(k) + "　論文の成立条件",
    link("outline.md", "writing/papers/P-" + k + "/outline.md") +
      "<p>文献で確認する背景と、自分で示すべき根拠を区別します。</p>" +
      D[k].ev
        .map(
          ([q, e, s]) =>
            `<div class=record>${evPill(s)}　<b>${esc(q)}</b><p>${esc(e)}</p></div>`,
        )
        .join("") +
      '<div class=hr><button class=link data-action="claims">章の引用候補を見る →</button></div>',
    evidence,
    [outlinePath(k)],
  );
}
function claim(line) {
  const a = C.find((v) => v.line == line);
  show(
    "第" + a.ch + "章　主張と引用候補",
    `<div class=focus><div class=k>引用マップの記載 · 研究者の確認前</div><h2>${esc(a.q)}</h2></div><p>${esc(a.refs)}</p><p class=small>◎ 主な根拠候補　○ 補強　△ 対比・反例</p><h3>確認状況</h3><p>${esc(a.st)}</p><p>${esc(a.note || "補足なし")}</p>${a.ids.map(refResult).join("")}<p>${link("引用マップ", "writing/citation_map.md", line)}</p>`,
    () => claim(line),
    ["writing/citation_map.md", line],
  );
}
function claimResult(a) {
  return `<button class=result data-action="claim" data-key="${a.line}">${tag("第" + a.ch + "章")}　${esc(a.ids.join(" · ") || "候補未登録")}<b>${esc(a.q)}</b><small>${esc(a.note || a.st)}</small></button>`;
}
function refResult(id) {
  let a = R[id],
    arr = C.filter((v) => v.ids.includes(id)),
    n = arr.length;
  return `<button class=result data-action="paper" data-key="${id}">${tag(id)}　${esc(a.name)}<b>${esc(a.desc)}</b>${n ? "<div class=compact>第" + arr[0].ch + "章　" + esc(arr[0].q) + (n > 1 ? "　ほか " + (n - 1) + " 件" : "") + "</div>" : ""}<small>${a.note ? "精読メモ" + (a.slide ? "・スライド" : "") + "あり　·　" : ""}${n ? "関連主張 " + n + " 件" : "引用先未登録"}　·　${esc(a.state.slice(0, 35))}</small></button>`;
}
function library(x = "", f = "books", s = "") {
  let data = { x, f, s };
  show(
    "文献と主張を探す",
    `<button class="action read" data-action="notes">精読メモ・スライドの一覧　${N.length} 件</button><input id=query aria-label="文献・主張の検索" placeholder="ID・著者・論文名・主張で検索" value="${esc(s)}"><div class=tools><select id=scope aria-label="テーマ"><option value="">全章</option>${Object.keys(
      D,
    )
      .map(
        (z) =>
          `<option value=${z} ${z == x ? "selected" : ""}>${grp(z)} ＋ 第${D[z].ch}章</option>`,
      )
      .join("")}</select><select id=type aria-label="表示">${Object.entries({
      books: "文献 → 主張",
      claims: "主張 → 文献",
      gap: "根拠を探す主張",
      orphan: "引用先未登録の文献",
    })
      .map(
        ([z, l]) =>
          `<option value=${z} ${z == f ? "selected" : ""}>${l}</option>`,
      )
      .join("")}</select></div><div class="chips searchchips" >${(cfg.examples || [])
      .filter((id) => R[id])
      .map(chip)
      .join(
        "",
      )}<small>全章で逆引き</small></div><div class=small id=stats></div><div id=results></div>`,
    () => library(data.x, data.f, data.s),
  );
  function search() {
    let x = (data.x = $("scope").value),
      f = (data.f = $("type").value),
      s = (data.s = $("query").value);
    const match = (v) =>
      s
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) => v.toLowerCase().includes(term));
    let exact = /^[a-z]-[0-9]+$/i.test(s.trim()) ? s.trim().toUpperCase() : "";
    let isBook = ["orphan", "books"].includes(f);
    let l = isBook
      ? (x ? papers(x) : Object.keys(R)).filter((i) => {
          let a = C.filter((v) => v.ids.includes(i));
          return (
            (f != "orphan" || !a.length) &&
            (!exact || exact === i) &&
            match(
              [
                i,
                R[i].title,
                R[i].name,
                R[i].desc,
                R[i].state,
                ...a.map((v) => v.q),
              ].join(" "),
            )
          );
        })
      : (x ? claimSet(x) : C).filter(
          (v) =>
            (f != "gap" || !v.ids.length) &&
            (!exact || v.ids.includes(exact)) &&
            match(
              [v.q, v.refs, v.note, ...v.ids.map((i) => R[i].name)].join(" "),
            ),
        );
    $("stats").textContent =
      l.length +
      " 件　·　" +
      (x
        ? "対応章の引用マップ" + (D[x].reading.length ? " ＋ 読書タスク" : "")
        : "全章の引用マップと文献台帳（台帳未登録の候補を含む）");
    $("results").innerHTML =
      l.map(isBook ? refResult : claimResult).join("") ||
      "<p>該当なし。条件を変えてください。</p>";
  }
  for (let id of ["query", "scope", "type"]) $(id).oninput = search;
  search();
}

// 精読メモ
const noteBooks = (name) => Object.values(R).filter((a) => a.note === name);
const noteButton = (name) =>
  name
    ? `<button class="action read" data-action="note" data-key="${esc(name)}">精読メモを読む</button>`
    : "";
const slideButton = (name) =>
  name
    ? `<button class="action read" data-action="slide" data-key="${esc(name)}">▶ スライド</button>`
    : "";
const slideOf = (name) =>
  noteBooks(name)[0]?.slide || S.find((s) => name.startsWith(s)) || "";
const noteLabel = (name) => name.replace(/^(\d{4})_/, "$1　").replaceAll("_", " ");
// x: テーマ。なければ全部。
function notes(x = "") {
  const data = { x: D[x] ? x : "" };
  show(
    "精読メモ・スライド",
    `<div class=tools><select id=notescope aria-label="テーマ"><option value="">すべてのテーマ　${N.length} 件</option>${Object.keys(D)
      .map(
        (z) =>
          `<option value="${z}" ${z === data.x ? "selected" : ""}>${grp(z)}　${esc(D[z].short)}　${D[z].read.length} 件</option>`,
      )
      .join("")}</select></div><p class=small id=notehint></p><div id=notelist></div>`,
    () => notes(data.x),
  );
  const draw = () => {
    const x = (data.x = $("notescope").value),
      list = x ? D[x].read : N;
    $("notehint").textContent = x
      ? "第" + D[x].ch + "章の引用マップ・読書タスク・代表の文献のうち、精読メモがあるもの。「読書中」は、メモはあるが読了の記録がないもの。"
      : "精読メモ " + N.length + " 件・スライド " + S.length + " 件";
    $("notelist").innerHTML =
      (x ? [] : S.filter((s) => !N.some((n) => slideOf(n) === s)))
        .map((s) => `<div class=notrow><span class=fill>${esc(noteLabel(s))}</span>${slideButton(s)}</div>`)
        .join("") +
      ([...list]
        .sort((a, b) => b.localeCompare(a))
        .map((name) => {
          const list = noteBooks(name),
            a = list[0];
          return `<div class=notrow><button class=result data-action="note" data-key="${esc(name)}">${list.map((v) => tag(v.id)).join(" ") || pill("文献リスト未登録", "amber")}　${esc(a ? a.name : noteLabel(name))} ${a ? statePill(a) : ""}${a ? "<b>" + esc(a.desc) + "</b>" : ""}</button>${slideButton(slideOf(name))}</div>`;
        })
        .join("") || "<p>精読メモはまだありません。</p>");
  };
  $("notescope").oninput = draw;
  draw();
}
function note(name) {
  if (!N.includes(name)) return;
  const list = noteBooks(name);
  openDoc(
    notePath(name),
    list[0]?.name || noteLabel(name),
    `<div class="row wrap">${list.map((a) => chip(a.id) + statePill(a)).join("")}${link("GitHub で見る", notePath(name))}${slideButton(slideOf(name))}</div>${list.length ? `<p class=small>${esc(list[0].state)}</p>` : ""}`,
    () => note(name),
  );
}
// リポジトリの中の md を開く(原稿、骨子、構成案など)。
function doc(path) {
  if (!F.has(path) || !path.endsWith(".md")) return;
  const name = path.startsWith(NOTES) && path.slice(NOTES.length, -3);
  if (N.includes(name)) return note(name);
  openDoc(
    path,
    docTitle(path),
    `<div class="row wrap">${link("GitHub で見る", path)}<span class=small id=docdate></span></div>`,
    () => doc(path),
  );
  docDate(path);
}
function docTitle(path) {
  for (const [x, v] of Object.entries(D)) {
    if (path === manuscriptPath(x)) return grp(x) + "　原稿案　" + v.short;
    if (path === outlinePath(x)) return grp(x) + "　成立条件と図の計画";
    if (path === historyPath(x)) return grp(x) + "　関連研究の歴史";
  }
  return (
    H.find((c) => c.path === path)?.title ||
    path.split("/").pop().slice(0, -3).replaceAll("_", " ")
  );
}
let docText = {},
  images = {};
function openDoc(path, title, top, again) {
  const sha = revision;
  const draw = (body) => {
    res.querySelector("#docbody").innerHTML = body;
    loadImages(sha);
  };
  show(title, top + "<div id=docbody><p role=status>読み込み中</p></div>", again, [path]);
  pop.classList.add("wide-note");
  if (docText[path]) return draw(docText[path]);
  const open = () => view === again && pop.open;
  readFile(store("repo"), store("token"), sha, path)
    .then(async (text) => {
      if (/\$/.test(text)) await loadKatex();
      const html = noteHTML(text, path);
      if (sha === revision) docText[path] = html;
      if (open()) draw(html);
    })
    .catch((e) => {
      if (open())
        draw(
          `<p class=warning role=alert>${esc(e instanceof HttpError || e.name === "TypeError" || e.name === "TimeoutError" ? explain(e) : "本文を表示できません。GitHub で開いてください。")}</p>`,
        );
    });
}
// 最後に直した日と内容。取れなくても本文は読めるので、失敗しても何も出さない。
const dates = {};
async function docDate(path) {
  const key = revision + path;
  try {
    dates[key] ??= JSON.parse(
      await github(
        store("repo"),
        store("token"),
        "commits?per_page=1&sha=" + revision + "&path=" + encodeURIComponent(path),
        "application/vnd.github+json",
      ),
    )[0]?.commit;
    const c = dates[key],
      slot = $("docdate");
    if (c && slot && key === revision + path && view && docTitle(path) === $("title").textContent)
      slot.textContent =
        "最終更新 " +
        new Date(c.committer.date).toLocaleDateString("ja-JP") +
        "　" +
        c.message.split("\n")[0];
  } catch {}
}
// 原稿の図も非公開なので、鍵つきで読んでから表示する。
async function loadImages(sha) {
  for (const img of res.querySelectorAll("img[data-path]")) {
    const path = img.dataset.path;
    try {
      images[sha + path] ??= URL.createObjectURL(
        await githubBlob(store("repo"), store("token"), sha, path),
      );
      img.src = images[sha + path];
    } catch {
      img.replaceWith("(図を読み込めません)");
    }
  }
}
function drafts() {
  const open = (path, label, cls = "mini") =>
    F.has(path)
      ? `<button class="${cls}" data-action="doc" data-key="${esc(path)}">${label}</button>`
      : "";
  show(
    "原稿",
    `<h3>投稿論文</h3>${Object.entries(D)
      .map(
        ([x, v]) =>
          `<div class=draft><div class="row bet"><b>${grp(x)}　${esc(v.name)}</b>${F.has(manuscriptPath(x)) ? "" : pill("原稿はまだ", "gray")}</div><div class=chips>${open(manuscriptPath(x), "原稿案を読む", "mini main")}${open(outlinePath(x), "成立条件と図の計画")}</div></div>`,
      )
      .join("")}
 <h3>博士論文</h3><div class=draft><div class="row bet"><b>全体の構成案</b></div><div class=chips>${open(PLAN, "構成案を読む", "mini main")}</div></div>${H.map(
   (c) =>
     `<div class=draft><b>${esc(c.title)}</b><div class=chips>${open(c.path, "原稿案を読む", "mini main")}${c.notes.map((p) => open(p, esc(p.split("_").pop().slice(0, -3)))).join("")}</div></div>`,
 ).join("")}
 <p class=small>main に入っている最新の版です。確認前の下書きを含むので、本文の注記も見てください。</p>`,
    drafts,
  );
}
// 読み上げつきスライド。中のプログラムを動かすので、鍵に触れない隔離した枠(sandbox、別オリジン扱い)で開く。
let slideText = {},
  frame = null;
function slide(name) {
  if (!S.includes(name)) return;
  const a = Object.values(R).find((v) => v.slide === name),
    again = () => slide(name),
    sha = revision;
  show("スライド　" + (a?.name || noteLabel(name)), "<p class=wait role=status>読み込み中</p>", again, [slidePath(name)]);
  pop.classList.add("wide-slide");
  const open = () => view === again && pop.open;
  const draw = (html) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts");
    f.allow = "screen-wake-lock *";
    f.title = "スライド";
    f.src = "slide.html";
    frame = { window: null, name, html };
    res.replaceChildren(f);
    frame.window = f.contentWindow;
  };
  if (slideText[name]) return draw(slideText[name]);
  readFile(store("repo"), store("token"), sha, slidePath(name))
    .then((text) => {
      // 外の書体は読み込まず、端末の書体で表示する。
      const html = text.replace(/<link\b[^>]*>/gi, "");
      if (sha === revision) slideText[name] = html;
      if (open()) draw(html);
    })
    .catch((e) => {
      if (open()) res.innerHTML = `<p class="wait warning" role=alert>${esc(explain(e))}</p>`;
    });
}
const slideSaves = () => {
  try {
    return JSON.parse(store("slides")) || {};
  } catch {
    return {};
  }
};
addEventListener("message", (e) => {
  if (!frame || e.source !== frame.window) return;
  if (e.data?.type === "ready")
    e.source.postMessage({ html: frame.html, saved: slideSaves()[frame.name] || {} }, "*");
  else if (e.data?.type === "save") {
    // 位置や速さなど、短い値だけを預かる。
    const kept = Object.entries(e.data.saved || {})
      .filter(([k, v]) => k.length < 60 && typeof v === "string" && v.length < 60)
      .slice(0, 10);
    store("slides", JSON.stringify({ ...slideSaves(), [frame.name]: Object.fromEntries(kept) }));
  }
});
function jump(i) {
  res.querySelectorAll(".memo h2,.memo h3,.memo h4")[i]?.scrollIntoView();
}
// 数式の表示(KaTeX)は大きいので、数式のあるメモを開いたときだけ読む。失敗したら式をそのまま出す。
let katexLoad;
function loadKatex() {
  return (katexLoad ||= new Promise((ok) => {
    const s = document.createElement("script");
    s.src = "katex.min.js";
    s.onload = ok;
    s.onerror = () => {
      katexLoad = null;
      ok();
    };
    document.head.append(s);
  }));
}
function math(tex, display) {
  try {
    return katex.renderToString(tex, {
      output: "mathml",
      displayMode: display,
      throwOnError: true,
      strict: "ignore",
    });
  } catch {
    return "<code>" + esc(tex) + "</code>";
  }
}
// Markdown を表示用に変える。文字は必ず esc を通し、書かれた HTML は動かさない。
function noteHTML(source, base = "") {
  const kept = [];
  const keep = (html, block = false) =>
    (block ? "\uE002" : "\uE000") + (kept.push(html) - 1) + "\uE001";
  const restore = (s) => {
    while (/[\uE000\uE002]\d+\uE001/.test(s))
      s = s.replace(/[\uE000\uE002](\d+)\uE001/g, (_, i) => kept[i]);
    return s;
  };
  const text = source
    .replace(/[\uE000-\uE004]/g, "")
    .replace(/\[\[([^\]|\n]+?)\\?\|([^\]\n]+)\]\]/g, "[[$1\uE004$2]]")
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .replace(/<\/?details>/g, "")
    .replace(/<summary>(.*?)<\/summary>/g, "\n**$1**\n")
    .replace(
      /^([ \t]*)(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n[ \t]*\2[ \t]*$/gm,
      (_, pad, f, code) => pad + keep("<pre>" + esc(code) + "</pre>", true),
    )
    .replace(/(`+)(?!`)([^\n]*?[^`\n])\1(?!`)/g, (_, f, code) =>
      keep("<code>" + esc(code.trim()) + "</code>"),
    )
    .replace(/<!--([\s\S]*?)-->/g, (_, s) =>
      keep('<p class="small remark">' + esc(s.trim()) + "</p>", true),
    )
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) =>
      keep("<div class=scroll>" + math(tex.trim(), true) + "</div>", true),
    )
    .replace(/\$(?![\s$])([^$\n]*?[^$\s])\$(?!\d)/g, (_, tex) =>
      keep(math(tex, false)),
    )
    .replace(/\\([|*_`$\[\]<>#\\-])/g, (_, c) => keep(esc(c)));
  const outside = (url, label) =>
    keep(
      `<a target="_blank" rel="noopener" href="${esc(url)}">${label} ↗</a>`,
    );
  // 文書の中の相対リンクを、リポジトリの中の場所に直す。
  const resolve = (url) => {
    let p = url.split("#")[0];
    try {
      p = decodeURI(p);
    } catch {}
    const out = base.split("/").slice(0, -1);
    for (const s of p.split("/"))
      if (s === "..") out.pop();
      else if (s && s !== ".") out.push(s);
    return out.join("/");
  };
  const inside = (path, label) =>
    path.endsWith(".md")
      ? keep(
          `<button class=inlink data-action="doc" data-key="${esc(path)}">${label}</button>`,
        )
      : keep(link("\uE003", path).replace("\uE003", label));
  const inline = (s) =>
    esc(
      s
        .replace(/!?\[\[([^\]|\uE004]+)(?:[|\uE004]([^\]]+))?\]\]/g, (_, target, label) => {
          const name = target.split("#")[0].split("/").pop().replace(/\.md$/, "");
          const shown = esc(label || target);
          const path = N.includes(name)
            ? notePath(name)
            : [...F].find((p) => p === name + ".md" || p.endsWith("/" + name + ".md"));
          return path ? inside(path, shown) : keep("<span class=ref>" + shown + "</span>");
        })
        .replace(/(!?)\[([^\]\n]*)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, (_, bang, label, url) => {
          if (/^https?:\/\//.test(url)) return outside(url, esc(label));
          const path = resolve(url);
          if (!F.has(path)) return label;
          return bang && /\.(png|jpe?g|gif|webp)$/i.test(path)
            ? keep(
                `<span class=fig><img data-path="${esc(path)}" alt="${esc(label)}"><small>${esc(label)}</small></span>`,
              )
            : inside(path, esc(label));
        })
        .replace(
          /(?<![\w/.])(https?:\/\/|10\.\d{4,9}\/)[\w\-./?=&%#:~+;()]*[\w/]/g,
          (u, p) => outside(p.startsWith("10.") ? "https://doi.org/" + u : u, esc(u)),
        ),
    )
      .replace(/\*\*(?!\s)(.+?)\*\*/g, "<b>$1</b>")
      .replace(/(?<![*\w])\*(?![\s*])([^*\n]+?)\*(?![*\w])/g, "<i>$1</i>")
      .replace(/~~(.+?)~~/g, "<s>$1</s>")
      .replace(/\[(事実|推測|仮説|要確認|要根拠)\]/g, "<span class=label>$1</span>");
  const cells = (l) =>
    l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => inline(c.trim()));
  const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/,
    HR = /^\s*([-*_])(?:\s*\1){2,}\s*$/,
    HEAD = /^(#{1,6})\s+(.+?)\s*#*$/,
    RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/,
    BLOCK = /^\s*\uE002\d+\uE001\s*$/;
  const toc = [];
  const isTable = (l, i) =>
    l[i].includes("|") && i + 1 < l.length && l[i + 1].includes("-") && l[i + 1].includes("|") && RULE.test(l[i + 1]);
  const starts = (l, i) =>
    !l[i].trim() || ITEM.test(l[i]) || HR.test(l[i]) || HEAD.test(l[i]) || BLOCK.test(l[i]) || /^\s*>/.test(l[i]) || isTable(l, i);
  function blocks(l) {
    let out = "",
      i = 0;
    while (i < l.length) {
      const s = l[i];
      let m;
      if (!s.trim()) i++;
      else if (BLOCK.test(s)) (out += s.trim()), i++;
      else if (HR.test(s)) (out += "<hr>"), i++;
      else if ((m = s.match(HEAD))) {
        const n = Math.min(4, m[1].length + 1),
          h = inline(m[2]);
        toc.push([n, h]);
        out += `<h${n}>${h}</h${n}>`;
        i++;
      } else if (isTable(l, i)) {
        out += "<div class=scroll><table><tr>" + cells(s).map((c) => "<th>" + c + "</th>").join("") + "</tr>";
        for (i += 2; i < l.length && l[i].includes("|") && l[i].trim(); i++)
          out += "<tr>" + cells(l[i]).map((c) => "<td>" + c + "</td>").join("") + "</tr>";
        out += "</table></div>";
      } else if (/^\s*>/.test(s)) {
        const q = [];
        while (i < l.length && /^\s*>/.test(l[i])) q.push(l[i++].replace(/^\s*> ?/, ""));
        out += "<blockquote>" + blocks(q) + "</blockquote>";
      } else if ((m = s.match(ITEM))) {
        const base = m[1].length,
          ordered = /\d/.test(m[2]);
        out += ordered ? `<ol start=${parseInt(m[2])}>` : "<ul>";
        while (i < l.length && (m = l[i].match(ITEM)) && m[1].length <= base + 1 && /\d/.test(m[2]) === ordered && !HR.test(l[i])) {
          const body = [m[3].replace(/^\[( |x|X)\] /, (_, c) => (c === " " ? "☐ " : "☑ "))];
          for (i++; i < l.length; i++) {
            const pad = l[i].match(/^\s*/)[0].length;
            if (l[i].trim() ? pad <= base + 1 : !(l[i + 1] && l[i + 1].trim() && l[i + 1].match(/^\s*/)[0].length > base + 1)) break;
            body.push(l[i]);
          }
          const pads = body.slice(1).filter((x) => x.trim()).map((x) => x.match(/^\s*/)[0].length),
            cut = pads.length ? Math.min(...pads) : 0;
          out += "<li>" + blocks([body[0], ...body.slice(1).map((x) => x.slice(cut))]) + "</li>";
          // 項目の間の空行では、番号を振り直さない。
          let j = i;
          while (j < l.length && !l[j].trim()) j++;
          if (j > i && j < l.length && (m = l[j].match(ITEM)) && Math.abs(m[1].length - base) <= 1 && /\d/.test(m[2]) === ordered && !HR.test(l[j])) i = j;
        }
        out += ordered ? "</ol>" : "</ul>";
      } else {
        const p = [inline(s.trim())];
        for (i++; i < l.length && !starts(l, i); i++) p.push(inline(l[i].trim()));
        out += "<p>" + p.join("<br>") + "</p>";
      }
    }
    return out;
  }
  const body = blocks(text.split("\n"));
  const plainHead = (h) => h.replace(/<[^>]*>/g, "");
  const index = toc
    .map(([n, h], i) => [n, plainHead(h), i])
    .filter(([n]) => n <= 4)
    .map(([n, h, i]) => `<button class="toc t${n}" data-action="jump" data-key="${i}">${h}</button>`)
    .join("");
  return restore(
    (toc.length > 2 ? `<details class=tocbox><summary>目次</summary>${index}</details>` : "") +
      "<article class=memo>" + body + "</article>",
  );
}

// All actions are explicit. Markdown is never evaluated as markup or code.
const actions = {
  library: () => library(),
  related: () => library(k),
  claims: () => library(k, "claims"),
  gap: () => library("", "gap"),
  orphan: () => library("", "orphan"),
  notes,
  note,
  drafts,
  doc,
  ask,
  askText,
  copyAsk: () => copyAsk(),
  slide,
  openTab,
  jump,
  status: () => statusView(),
  logs: () => statusView(true),
  evidence,
  tasks: allTasks,
  sources,
  forget,
  back: goBack,
  close: () => pop.close(),
  select,
  paper,
  taskDetail: (id) => taskDetail(Number(id)),
  claim: (id) => claim(Number(id)),
  sync,
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-action]");
  if (b && Object.hasOwn(actions, b.dataset.action))
    actions[b.dataset.action](b.dataset.key);
});

let syncing = false,
  pending = null,
  checked = null,
  failed = false;
function indicate(message, warning = false) {
  $("sync").textContent = message;
  $("sync").classList.toggle("warning", warning);
  $("when").textContent = checked
    ? "最終確認 " +
      new Date(checked).toLocaleString("ja-JP", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
}
function applyPending() {
  if (pop.open || !pending) return;
  const { sha, parsed, config } = pending;
  [D, T, R, C, W, N, S, H, F] = parsed;
  cfg = config;
  if (!D[k]) k = Object.keys(D)[0];
  $("topic").textContent = cfg.title ? "　/　" + cfg.title : "";
  $("goal").textContent = cfg.subtitle || "";
  revision = sha;
  docText = {};
  slideText = {};
  tabState = {};
  drawTabs();
  pending = null;
  $("revision").textContent = "main · " + sha.slice(0, 7);
  document
    .querySelectorAll("header button")
    .forEach((b) => (b.disabled = false));
  render();
}
function report(message = "") {
  if (failed)
    indicate(
      revision
        ? "前に読んだ版を表示中 · " + message
        : message || "取得できません",
      true,
    );
  else
    indicate(pending ? "詳細を閉じると最新版を表示" : "自動更新中 · 5分ごと");
}
pop.addEventListener("close", () => {
  // 枠を外して、読み上げを止める。
  if (!pop.open && tab !== "home") {
    // 「閉じる」で閉じたタブは、次は最初から開く。
    delete tabState[tab];
    tab = "home";
    drawTabs();
  }
  if (frame && !pop.open) {
    res.innerHTML = "";
    frame = null;
  }
  applyPending();
  report();
});
// 鍵とリポジトリ名は、この端末のブラウザーだけに置く。送り先は api.github.com だけ(index.html の CSP でも制限)。
function store(name, value) {
  try {
    if (value === undefined) return localStorage.getItem("desk-" + name) || "";
    if (value === null) localStorage.removeItem("desk-" + name);
    else localStorage.setItem("desk-" + name, value);
  } catch {
    return "";
  }
}
class HttpError extends Error {
  constructor(status) {
    super("GitHub " + status);
    this.status = status;
  }
}
async function github(repo, token, path, accept) {
  const r = await fetch("https://api.github.com/repos/" + repo + "/" + path, {
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(45000),
    headers: { Authorization: "Bearer " + token, Accept: accept },
  });
  if (!r.ok) throw new HttpError(r.status);
  return r.text();
}
async function githubBlob(repo, token, sha, path) {
  const r = await fetch(
    "https://api.github.com/repos/" + repo + "/contents/" + encodeURI(path) + "?ref=" + sha,
    {
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(45000),
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github.raw+json" },
    },
  );
  if (!r.ok) throw new HttpError(r.status);
  const type = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" }[path.split(".").pop().toLowerCase()];
  return new Blob([await r.arrayBuffer()], { type });
}
async function readFile(repo, token, sha, path) {
  return (
    await github(
      repo,
      token,
      "contents/" + encodeURI(path) + "?ref=" + sha,
      "application/vnd.github.raw+json",
    )
  )
    .replace(/^\uFEFF/, "")
    .replaceAll("\r\n", "\n");
}
// 精読メモや原稿は、一覧だけを先に読み、本文は開いたときに読む。
async function listPaths(repo, token, sha) {
  const { tree } = JSON.parse(
    await github(
      repo,
      token,
      "git/trees/" + sha + "?recursive=1",
      "application/vnd.github+json",
    ),
  );
  return tree.filter((v) => v.type === "blob").map((v) => v.path);
}
async function load(repo, token) {
  const sha = (
    await github(repo, token, "commits/main", "application/vnd.github.sha")
  ).trim();
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("Invalid version");
  if (sha === revision) return null;
  // すべて同じ版から読む。
  const file = (path) => readFile(repo, token, sha, path);
  const config = JSON.parse(await file(CONFIG)),
    text = {},
    missing = [];
  let paths;
  await Promise.all([
    listPaths(repo, token, sha).then((v) => (paths = v)),
    ...filesFor(config).map(async (path) => {
      try {
        text[path] = await file(path);
      } catch (e) {
        if (e.status !== 404) throw e;
        missing.push(path + " がありません");
      }
    }),
  ]);
  const parsed = parse(text, config, paths);
  parsed[4].unshift(...missing);
  return { sha, parsed, config };
}
function setup(message = "") {
  if (!$("setup")) {
    $("app").innerHTML = `<form class="panel setup" id=setup autocomplete=off><h2>この端末で使えるようにする</h2>
 <p>GitHub の読み取り専用の鍵を1回だけ入力します。鍵はこの端末のブラウザーだけに保存し、GitHub 以外には送りません。</p>
 <label>リポジトリ(所有者/名前)<input id=repo required pattern="[A-Za-z0-9_.\\-]+/[A-Za-z0-9_.\\-]+" autocapitalize=none spellcheck=false value="${esc(store("repo"))}"></label>
 <label>鍵(github_pat_ で始まる文字列)<input id=token type=password required autocomplete=off></label>
 <p class=warning id=setupmsg role=alert></p><button class=action>確かめて開く</button></form>`;
    $("setup").addEventListener("submit", async (e) => {
      e.preventDefault();
      const repo = $("repo").value.trim(),
        token = $("token").value.trim();
      // 権限が広すぎる旧式の鍵は受け付けない。
      if (!token.startsWith("github_pat_"))
        return setup("「Fine-grained」の鍵(github_pat_ で始まるもの)を使ってください。");
      setup("確認中です");
      try {
        await github(repo, token, "contents/" + CONFIG, "application/vnd.github.raw+json");
      } catch (err) {
        return setup(explain(err));
      }
      store("repo", repo);
      store("token", token);
      if (store("token") !== token)
        return setup("このブラウザーでは保存できません。シークレットモードを解除してください。");
      $("app").innerHTML = "";
      sync();
    });
  }
  $("setupmsg").textContent = message;
}
function explain(e) {
  if (e.status === 401) return "鍵が正しくないか、期限が切れています。";
  if (e.status === 403) return "GitHub に断られました。鍵の権限を確かめるか、しばらく待ってください。";
  if (e.status === 404)
    return "見つかりません。リポジトリ名と、鍵の対象・権限(Contents: Read-only)を確かめてください。";
  return "GitHub に接続できません。通信を確かめてください。";
}
function forget() {
  store("token", null);
  location.reload();
}
async function sync() {
  if (syncing) return;
  const repo = store("repo"),
    token = store("token");
  if (!repo || !token) {
    indicate("鍵が未設定です");
    return setup();
  }
  syncing = true;
  $("sync-btn").disabled = true;
  indicate("更新を確認中");
  let message = "";
  try {
    pending = (await load(repo, token)) || pending;
    applyPending();
    checked = Date.now();
    failed = false;
  } catch (e) {
    failed = true;
    message = e instanceof SyntaxError ? "設定(config.json)を読み取れません。" : explain(e);
    if (e.status === 401) {
      // 期限切れの鍵を残さない。表示中の内容はそのままにする。
      store("token", null);
      if (!revision) setup(message);
    } else if (!revision) $("app").textContent = message;
  } finally {
    syncing = false;
    $("sync-btn").disabled = false;
    report(message);
  }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
});
setInterval(() => {
  if (!document.hidden) sync();
}, 300000);
// ほかのサイトの枠の中では動かさない。
if (top === self) sync();
else $("app").textContent = "この画面は単独で開いてください。";
