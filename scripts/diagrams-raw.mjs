// Raw (non-Mermaid) diagrams: a true swimlane workflow and a role x operation permissions matrix.
// Both return an HTML/SVG string that build-diagrams.mjs renders as-is. Every fact is taken from
// src/server/workflow/transitions.ts, src/server/actions/*.ts (actionUser roles) and src/server/access.ts.

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/* ------------------------------------------------------------------ swimlane */
export function swimlane(lang) {
  const ar = lang === "ar";
  const t = (a, e) => (ar ? a : e);
  const LW = 214, TOP = 64, RH = 74, PAD = 14;
  const lanes = [
    { k: "BEN", n: t("المستفيد", "Beneficiary"), c: "#e3eefc", s: "#2a5db0" },
    { k: "MGR", n: t("مدير الشكاوى", "Complaints manager"), c: "#e2f1e9", s: "#0b5d45" },
    { k: "RES", n: t("الباحث", "Researcher"), c: "#fdf0d5", s: "#b07a10" },
    { k: "COM", n: t("عضو اللجنة", "Committee member"), c: "#f3e3f4", s: "#8a3b8f" },
    { k: "PRV", n: t("مقدم الخدمة والإدارة المساندة", "Provider and support department"), c: "#f6e0dc", s: "#b0452a" },
  ];
  const li = Object.fromEntries(lanes.map((l, i) => [l.k, i]));
  const rows = 18;
  const W = LW * lanes.length, H = TOP + rows * RH + 20;
  const nodes = {};
  // kind: s start/end (pill), p process, d decision, e end terminal
  const N = (id, lane, row, label, kind = "p", dx = 0, w = 172) => {
    const h = kind === "d" ? 62 : 46;
    nodes[id] = { id, lane, row, label, kind, w: kind === "d" ? Math.min(w, 150) : w, h, x: li[lane] * LW + LW / 2 + dx, y: TOP + (row - 1) * RH + RH / 2 };
  };
  N("a1", "BEN", 1, t("تقديم الشكوى\nT1", "Submit complaint\nT1"), "s");
  N("m1", "MGR", 2, t("بدء الفرز\nT2", "Start screening\nT2"));
  N("m2", "MGR", 3, t("مقبولة شكلاً؟", "Formally valid?"), "d", -40, 130);
  N("m3", "MGR", 3, t("رفض شكلاً\nT3", "Reject\nT3"), "e", 84, 66);
  N("m4", "MGR", 4, t("إسناد لباحث\nT4 (وT5 إعادة الإسناد)", "Assign researcher\nT4 (T5 reassign)"));
  N("r1", "RES", 5, t("بدء الدراسة\nT6", "Start study\nT6"));
  N("r2", "RES", 6, t("معلومات ناقصة؟", "Information missing?"), "d");
  N("b1", "BEN", 7, t("الرد على طلب إفادة\nموجّه له", "Answer a request\naddressed to them"), "p", 0, 160);
  N("p1", "PRV", 7, t("الرد على طلب إفادة\nT7 ثم T8 تلقائياً", "Answer request\nT7 then T8 (auto)"), "p", 0, 176);
  N("r3", "RES", 8, t("كتابة النتائج\nوالتوصية", "Write findings\nand recommendation"));
  N("r4", "RES", 9, t("رفع للجنة\nT9", "Submit to committee\nT9"));
  N("c1", "COM", 10, t("إقرار تعارض المصالح\n(اعتذار نهائي أو متابعة)", "Conflict declaration\n(final recusal or clear)"));
  N("c2", "COM", 11, t("التصويت\n(غير المعتذرين)", "Vote\n(non-recused members)"));
  N("c3", "COM", 12, t("نصاب\nوأغلبية؟", "Quorum and\nmajority?"), "d", -46, 124);
  N("c5", "COM", 12, t("لا قرار\nT10 اختياري", "No decision\nT10 optional"), "e", 62, 84);
  N("c4", "COM", 13, t("إصدار القرار\nT11", "Issue decision\nT11"));
  N("b2", "BEN", 14, t("الاطلاع على القرار\nوتقييم الخدمة", "Read decision\nand rate service"), "p", 0, 160);
  N("m5", "MGR", 14, t("يتطلب إجراءً\nمن المزوّد؟", "Provider action\nrequired?"), "d", -20);
  N("m6", "MGR", 14, t("إغلاق\nT13", "Close\nT13"), "e", 80, 62);
  N("m7", "MGR", 15, t("إحالة للتنفيذ\nT12", "Refer to provider\nT12"));
  N("p2", "PRV", 16, t("الإبلاغ عن التنفيذ\nT14", "Report implementation\nT14"));
  N("r5", "RES", 17, t("البلاغ مطابق؟", "Report acceptable?"), "d");
  N("m8", "MGR", 18, t("إغلاق الشكوى\nT17 (بعد التحقق T16)", "Close complaint\nT17 (after verify T16)"), "s");

  const A = (id) => nodes[id];
  const bot = (n) => [n.x, n.y + n.h / 2], top = (n) => [n.x, n.y - n.h / 2];
  const lft = (n) => [n.x - n.w / 2, n.y], rgt = (n) => [n.x + n.w / 2, n.y];
  const edges = [];
  const E = (pts, label, dashed = false, lx = null, ly = null) => edges.push({ pts, label, dashed, lx, ly });
  const zr = (a, b) => {
    // down from a, across, down into b
    const [x1, y1] = bot(a), [x2, y2] = top(b), my = (y1 + y2) / 2;
    return x1 === x2 ? [[x1, y1], [x2, y2]] : [[x1, y1], [x1, my], [x2, my], [x2, y2]];
  };
  const yes = t("نعم", "Yes"), no = t("لا", "No");
  E(zr(A("a1"), A("m1")));
  E(zr(A("m1"), A("m2")));
  E([rgt(A("m2")), lft(A("m3"))], no, false, A("m2").x + 78, A("m2").y - 8);
  E(zr(A("m2"), A("m4")), yes, false, A("m2").x + 14, A("m2").y + 38);
  E(zr(A("m4"), A("r1")));
  E(zr(A("r1"), A("r2")));
  E([...zr(A("r2"), A("p1"))], yes, true, A("r2").x + 20, A("r2").y + 40);
  E([[A("r2").x, A("r2").y + 31], [A("r2").x, A("r2").y + 44], [A("b1").x, A("r2").y + 44], [A("b1").x, top(A("b1"))[1]]], yes + " (T7)", true, A("b1").x + 38, A("r2").y + 38);
  // answers return to the researcher's findings step
  E([[A("p1").x, bot(A("p1"))[1]], [A("p1").x, A("p1").y + 36], [A("r3").x + 40, A("p1").y + 36], [A("r3").x + 40, top(A("r3"))[1]]], "", true);
  E([[A("b1").x, bot(A("b1"))[1]], [A("b1").x, A("b1").y + 40], [A("r3").x - 40, A("b1").y + 40], [A("r3").x - 40, top(A("r3"))[1]]], "", true);
  E([rgt(A("r2")), [A("r2").x + 98, A("r2").y], [A("r2").x + 98, A("r3").y], rgt(A("r3"))], no, false, A("r2").x + 86, A("r2").y - 7);
  E(zr(A("r3"), A("r4")));
  E(zr(A("r4"), A("c1")));
  E(zr(A("c1"), A("c2")));
  E(zr(A("c2"), A("c3")));
  E([rgt(A("c3")), lft(A("c5"))], no, false, A("c3").x + 40, A("c3").y - 8);
  E(zr(A("c3"), A("c4")), yes, false, A("c3").x + 14, A("c3").y + 38);
  // T10 back to the researcher's study (optional, with a reason)
  E([rgt(A("c5")), [LW * 4 - 5, A("c5").y], [LW * 4 - 5, A("r1").y], rgt(A("r1"))], "T10", true, LW * 4 - 18, (A("c5").y + A("r1").y) / 2);
  E(zr(A("c4"), A("m5")));
  E([lft(A("c4")), [A("b2").x, A("c4").y], top(A("b2"))], "", true);
  E([rgt(A("m5")), lft(A("m6"))], no, false, A("m5").x + 63, A("m5").y - 9);
  E(zr(A("m5"), A("m7")), yes, false, A("m5").x + 14, A("m5").y + 38);
  E(zr(A("m7"), A("p2")));
  E(zr(A("p2"), A("r5")));
  E([[A("r5").x - 75, A("r5").y], [A("r5").x - 100, A("r5").y], [A("r5").x - 100, A("p2").y], [A("p2").x - 86, A("p2").y]], no + " T15", false, A("r5").x - 62, (A("r5").y + A("p2").y) / 2 + 4);
  E(zr(A("r5"), A("m8")), yes + " T16", false, A("r5").x + 14, A("r5").y + 40);

  const fs = 14, font = `font-family:"IBM Plex Sans Arabic",system-ui,sans-serif`;
  const dir = ar ? "rtl" : "ltr";
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="${font};direction:${dir}">
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#44504a"/></marker></defs>
<rect width="${W}" height="${H}" fill="#fff"/>`;
  lanes.forEach((l, i) => {
    s += `<rect x="${i * LW}" y="0" width="${LW}" height="${H}" fill="${l.c}" fill-opacity=".35" stroke="${l.s}" stroke-width="1.2"/>`;
    s += `<rect x="${i * LW}" y="0" width="${LW}" height="${TOP - 14}" fill="${l.s}"/>`;
    const parts = l.n.length > 22 ? l.n.split(/ (?=والإدارة|and )/) : [l.n];
    parts.forEach((p, j) => { s += `<text x="${i * LW + LW / 2}" y="${(TOP - 14) / 2 + 5 + (j - (parts.length - 1) / 2) * 17}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${esc(p)}</text>`; });
  });
  for (const e of edges) {
    if (e.pts.length < 2) continue;
    s += `<polyline points="${e.pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="#44504a" stroke-width="1.6"${e.dashed ? ' stroke-dasharray="6 4"' : ""} marker-end="url(#ah)"/>`;
    if (e.label) {
      const mid = e.pts[Math.floor((e.pts.length - 1) / 2)];
      const lx = e.lx ?? mid[0] + 6, ly = e.ly ?? mid[1] - 6;
      s += `<text x="${lx}" y="${ly}" font-size="12.5" font-weight="700" fill="#1d3a2f" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(e.label)}</text>`;
    }
  }
  const lanec = (id) => lanes[li[nodes[id].lane]];
  for (const n of Object.values(nodes)) {
    const l = lanec(n.id), x = n.x - n.w / 2, y = n.y - n.h / 2;
    if (n.kind === "d") s += `<polygon points="${n.x},${y} ${n.x + n.w / 2},${n.y} ${n.x},${y + n.h} ${n.x - n.w / 2},${n.y}" fill="#fff" stroke="${l.s}" stroke-width="2"/>`;
    else if (n.kind === "s" || n.kind === "e") s += `<rect x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="${n.h / 2}" fill="${n.kind === "s" ? l.s : "#fff"}" stroke="${l.s}" stroke-width="2"/>`;
    else s += `<rect x="${x}" y="${y}" width="${n.w}" height="${n.h}" rx="7" fill="#fff" stroke="${l.s}" stroke-width="2"/>`;
    const ls = n.label.split("\n"), color = n.kind === "s" ? "#fff" : "#10261d", size = n.kind === "d" || n.kind === "e" ? 12.5 : fs;
    ls.forEach((ln, i) => { s += `<text x="${n.x}" y="${n.y + 5 + (i - (ls.length - 1) / 2) * 16}" text-anchor="middle" font-size="${size}" fill="${color}" font-weight="${i === 0 ? 600 : 500}">${esc(ln)}</text>`; });
  }
  s += `</svg>`;
  return s;
}

/* ---------------------------------------------------------------- permissions */
export function permissions(lang) {
  const ar = lang === "ar";
  const t = (a, e) => (ar ? a : e);
  const roles = [
    t("المستفيد", "Beneficiary"), t("مدير الشكاوى", "Complaints manager"), t("الباحث", "Researcher"),
    t("عضو اللجنة", "Committee member"), t("الإدارة المساندة", "Support department"), t("مقدم الخدمة", "Service provider"),
  ];
  const OWN = t("نطاقه", "own scope");
  // cell codes: Y = allowed, S = allowed within the scope in the note, - = not allowed
  const groups = [
    [t("رؤية السجلات (access.ts: complaintScope)", "Record visibility (access.ts: complaintScope)"), [
      [t("الشكاوى المرئية", "Complaints visible"), ["S:" + t("شكاواه فقط", "own only"), "Y:" + t("الكل", "all"), "S:" + t("المسندة إليه", "assigned to them"), "S:" + t("المعروضة على اللجنة أو ذات القرار أو المُعادة", "under review, decided or returned"), "S:" + t("التي فيها طلب لإدارته", "with a request to their department"), "S:" + t("شكاوى منشأته مع طلب أو قرار مقبول", "own provider: with a request or an upheld decision")]],
      [t("تفاصيل الشكوى للجنة", "Case details for committee"), ["-", "-", "-", "S:" + t("بعد الإقرار «لا تعارض» فقط", "only after a CLEAR declaration"), "-", "-"]],
      [t("تنزيل المرفقات", "Download attachments"), ["S:" + t("مرفقات الشكوى فقط", "complaint files only"), "Y", "Y", "S:" + t("بعد الإقرار", "after declaration"), "S:" + t("الشكوى وردود إدارته", "complaint and own replies"), "S:" + t("الشكوى والتنفيذ وردوده", "complaint, implementation, own replies")]],
    ]],
    [t("إجراءات الشكوى (actionUser في الخادم)", "Complaint actions (server actionUser)"), [
      [t("تقديم الشكوى وإضافة مستندات (T1)", "File a complaint and add documents (T1)"), ["Y", "-", "-", "-", "-", "-"]],
      [t("الترجمة والمساعد وتقييم الخدمة", "Translation, assistant, satisfaction rating"), ["Y", "-", "-", "-", "-", "-"]],
      [t("الفرز والرفض وإسناد الباحث وإعادة الإسناد (T2–T5)", "Screen, reject, assign and reassign (T2–T5)"), ["-", "Y", "-", "-", "-", "-"]],
      [t("إحالة القرار للتنفيذ والإغلاق (T12، T13، T17)", "Refer for implementation and close (T12, T13, T17)"), ["-", "Y", "-", "-", "-", "-"]],
      [t("بدء الدراسة وطلب الإفادات والتوصية ورفعها (T6، T7، T9)", "Start study, info requests, recommendation, submit (T6, T7, T9)"), ["-", "-", "S:" + t("المسندة إليه", "assigned"), "-", "-", "-"]],
      [t("ملاحظة داخلية", "Internal note"), ["-", "Y", "S:" + t("المسندة إليه", "assigned"), "-", "-", "-"]],
      [t("الرد على طلب إفادة (T8)", "Answer an information request (T8)"), ["S:" + t("طلب موجّه له", "request addressed to them"), "-", "-", "-", "S:" + t("طلبات إدارته", "own department"), "S:" + t("طلبات منشأته", "own provider")]],
      [t("الإبلاغ عن التنفيذ (T14)", "Report implementation (T14)"), ["-", "-", "-", "-", "-", "Y"]],
      [t("قبول أو رفض بلاغ التنفيذ (T15، T16)", "Accept or reject the report (T15, T16)"), ["-", "-", "S:" + t("المسندة إليه", "assigned"), "-", "-", "-"]],
      [t("الإقرار والتصويت وإصدار القرار والإعادة (T10، T11)", "Declare, vote, decide, return (T10, T11)"), ["-", "-", "-", "Y", "-", "-"]],
    ]],
    [t("الإدارة والرقابة", "Administration and oversight"), [
      [t("المستخدمون والبيانات المرجعية والعتبات", "Users, reference data, thresholds"), ["-", "Y", "-", "-", "-", "-"]],
      [t("التقارير والتصدير وسجل التدقيق والرسائل المحاكاة", "Reports, exports, audit log, simulated outbox"), ["-", "Y", "-", "-", "-", "-"]],
      [t("طباعة الشكوى (print/complaints)", "Print complaint (print/complaints)"), ["-", "Y", "Y", "Y", "-", "-"]],
      [t("طباعة القرار (print/decisions)", "Print decision (print/decisions)"), ["S:" + t("بعد القرار", "after decision"), "Y", "S:" + t("المسندة", "assigned"), "Y", "S:" + t("نطاقه", "scope"), "S:" + t("نطاقه", "scope")]],
      [t("الإشعارات والملف الشخصي وكلمة المرور", "Notifications, profile, password"), ["Y", "Y", "Y", "Y", "Y", "Y"]],
    ]],
  ];
  const cell = (c) => {
    if (c === "Y") return `<td class="y">●</td>`;
    if (c === "-") return `<td class="n">—</td>`;
    if (c.startsWith("Y:")) return `<td class="y">● <small>${esc(c.slice(2))}</small></td>`;
    return `<td class="s">◐ <small>${esc(c.slice(2))}</small></td>`;
  };
  let h = `<div class="pm" style="font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;direction:${ar ? "rtl" : "ltr"};width:1180px;background:#fff;padding:6px">
<style>.pm table{border-collapse:collapse;width:100%;font-size:15px}.pm th,.pm td{border:1px solid #b9c4be;padding:6px 8px;vertical-align:middle;text-align:center}
.pm th{background:#0b5d45;color:#fff;font-weight:700}.pm td.op{text-align:${ar ? "right" : "left"};font-weight:600;background:#f6f9f7;width:25%}
.pm tr.g td{background:#dfeee7;text-align:${ar ? "right" : "left"};font-weight:700;color:#0b5d45}.pm td.y{color:#0b5d45;font-weight:700;background:#eaf6ef}
.pm td.s{background:#fff7e3;color:#6b4a00}.pm td.n{color:#9aa39f}.pm small{display:block;font-size:12.5px;font-weight:500;color:#4a3a10;line-height:1.35}.pm td.y small{color:#1d3a2f}
.pm .lg{margin-top:8px;font-size:14px;color:#33413a}</style>
<table><thead><tr><th>${t("العملية أو المورد", "Operation or resource")}</th>${roles.map((r) => `<th>${esc(r)}</th>`).join("")}</tr></thead><tbody>`;
  for (const [g, rs] of groups) {
    h += `<tr class="g"><td colspan="${roles.length + 1}">${esc(g)}</td></tr>`;
    for (const [op, cs] of rs) h += `<tr><td class="op">${esc(op)}</td>${cs.map(cell).join("")}</tr>`;
  }
  h += `</tbody></table><div class="lg">● ${t("مسموح", "allowed")} &nbsp; ◐ ${t("مسموح ضمن النطاق المذكور فقط (فحص على مستوى السجل)", "allowed within the stated scope only (record-level check)")} &nbsp; — ${t("غير مسموح (يرفضه الخادم)", "not allowed (refused by the server)")}. ${t("المصدر: src/server/access.ts وactionUser في إجراءات الخادم ومحرك الانتقالات.", "Source: src/server/access.ts, actionUser in the server actions, and the transition engine.")}</div></div>`;
  return h;
}

/* ------------------------------------------------------------------ use case */
// UML use case diagram drawn with real symbols: stick-figure actors, ellipse use cases, a system boundary,
// «include» (base -> included) and «extend» (extension -> base) as dashed open arrows.
export function useCase(lang) {
  const ar = lang === "ar";
  const t = (a, e) => (ar ? a : e);
  const RH = 66, TOP = 70, C1 = 430, C2 = 800, RX1 = 150, RX2 = 118, RY = 27;
  const uc = {};
  const U = (id, col, row, a, e) => { uc[id] = { id, x: col === 1 ? C1 : C2, y: TOP + row * RH, rx: col === 1 ? RX1 : RX2, label: t(a, e) }; };
  U("02", 1, 0.6, "UC-02 الدخول بكلمة المرور", "UC-02 Sign in with password");
  U("03", 1, 1.6, "UC-03 الدخول برمز التحقق", "UC-03 Sign in with one-time code");
  U("01", 1, 2.8, "UC-01 التسجيل كمستفيد", "UC-01 Register as beneficiary");
  U("04", 1, 4, "UC-04 تقديم شكوى", "UC-04 Submit complaint");
  U("18", 2, 3.2, "UC-18 المساعد والترجمة الاختيارية", "UC-18 Assistant and optional translation");
  U("04a", 2, 4.6, "إرفاق مستندات", "Attach documents");
  U("05", 1, 5.4, "UC-05 متابعة الشكوى والقرار", "UC-05 Track complaint and decision");
  U("05a", 2, 5.9, "طباعة القرار", "Print decision");
  U("09", 1, 7, "UC-09 الرد على طلب إفادة", "UC-09 Answer information request");
  U("13", 1, 8.1, "UC-13 الإبلاغ عن التنفيذ", "UC-13 Report implementation");
  U("N", 2, 7.6, "إرسال الإشعارات والرسائل", "Send notifications and messages");
  U("11", 1, 9.4, "UC-11 إصدار القرار", "UC-11 Issue decision");
  U("11a", 2, 9.9, "إقرار تعارض المصالح والتصويت", "Conflict declaration and vote");
  U("11b", 1, 10.5, "الإعادة للدراسة", "Return for study");
  U("06", 1, 11.8, "UC-06 فرز الشكوى", "UC-06 Screen complaint");
  U("07", 1, 12.8, "UC-07 الإسناد وإعادة الإسناد", "UC-07 Assign and reassign");
  U("07a", 2, 12.8, "عرض ترشيح الباحث", "Show researcher recommendation");
  U("12", 1, 13.8, "UC-12 إحالة القرار للتنفيذ", "UC-12 Refer decision for implementation");
  U("15", 1, 14.8, "UC-15 إغلاق الشكوى", "UC-15 Close complaint");
  U("16", 1, 15.8, "UC-16 المستخدمون والبيانات المرجعية", "UC-16 Users and reference data");
  U("17", 1, 16.8, "UC-17 المتابعة والتقارير والتدقيق", "UC-17 Monitoring, reports, audit");
  U("08", 1, 18.1, "UC-08 الدراسة وطلب الإفادة", "UC-08 Study and request information");
  U("08a", 2, 18.1, "ملاحظة داخلية", "Internal note");
  U("10", 1, 19.1, "UC-10 رفع النتائج إلى اللجنة", "UC-10 Submit findings to committee");
  U("14", 1, 20.1, "UC-14 التحقق من التنفيذ", "UC-14 Verify implementation");
  const AX = 90, EX = 1180;
  const act = {};
  const Ac = (id, x, rowY, a, e, ext = false) => { act[id] = { id, x, y: TOP + rowY * RH, label: t(a, e), ext }; };
  Ac("USR", AX, 1.1, "أي مستخدم مسجّل", "Any registered user");
  Ac("BEN", AX, 4.1, "المستفيد", "Beneficiary");
  Ac("DEP", AX, 6.3, "ممثل الإدارة المساندة", "Support department rep");
  Ac("PRV", AX, 8.1, "ممثل مقدم الخدمة", "Service provider rep");
  Ac("COM", AX, 10, "عضو اللجنة", "Committee member");
  Ac("MGR", AX, 14.3, "مدير الشكاوى", "Complaints manager");
  Ac("RES", AX, 19.1, "الباحث", "Researcher");
  Ac("TR", EX, 3.2, "خدمة الترجمة (خارجية)", "Translation service (external)", true);
  Ac("SMS", EX, 7.6, "خدمة الرسائل (محاكاة)", "Messaging service (simulated)", true);
  const W = 1290, H = TOP + 21.4 * RH;
  const edgePt = (u, tx, ty) => { const dx = tx - u.x, dy = ty - u.y, k = 1 / Math.sqrt((dx / u.rx) ** 2 + (dy / RY) ** 2); return [u.x + dx * k, u.y + dy * k]; };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;direction:${ar ? "rtl" : "ltr"}">
<defs><marker id="op" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1 1L9 5L1 9" fill="none" stroke="#44504a" stroke-width="1.5"/></marker></defs>
<rect width="${W}" height="${H}" fill="#fff"/>
<rect x="260" y="30" width="${C2 + RX2 + 28 - 260}" height="${H - 50}" rx="6" fill="#fbfaf7" stroke="#0b5d45" stroke-width="2"/>
<text x="${(260 + C2 + RX2 + 28) / 2}" y="54" text-anchor="middle" font-size="17" font-weight="700" fill="#0b5d45">${esc(t("منصة إنصاف (حدّ النظام)", "Ensaf platform (system boundary)"))}</text>`;
  const assoc = (a, id) => {
    const A = act[a], u = uc[id];
    const ext = A.ext;
    const [x2, y2] = ext ? edgePt(u, A.x, A.y) : [u.x - u.rx, u.y];
    let pts;
    if (a === "SMS" && id === "03") pts = [[u.x + u.rx, u.y], [1060, u.y], [EX - 30, A.y - 10]];
    else pts = [[A.x + (ext ? -22 : 22), A.y - 8], [x2, y2]];
    s += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#44504a" stroke-width="1.4"/>`;
  };
  const rel = (from, to, label) => {
    const a = uc[from], b = uc[to];
    const p1 = edgePt(a, b.x, b.y), p2 = edgePt(b, a.x, a.y);
    s += `<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="#44504a" stroke-width="1.5" stroke-dasharray="7 5" marker-end="url(#op)"/>`;
    s += `<text x="${((p1[0] + p2[0]) / 2).toFixed(1)}" y="${((p1[1] + p2[1]) / 2 - 7).toFixed(1)}" text-anchor="middle" font-size="13" fill="#1d3a2f" paint-order="stroke" stroke="#fbfaf7" stroke-width="4">«${label}»</text>`;
  };
  const links = [["USR", "02"], ["USR", "03"], ["BEN", "01"], ["BEN", "04"], ["BEN", "05"], ["BEN", "09"], ["DEP", "09"], ["PRV", "09"], ["PRV", "13"], ["COM", "11"], ["COM", "11b"],
    ["MGR", "06"], ["MGR", "07"], ["MGR", "12"], ["MGR", "15"], ["MGR", "16"], ["MGR", "17"], ["RES", "08"], ["RES", "10"], ["RES", "14"], ["TR", "18"], ["SMS", "03"], ["SMS", "N"]];
  for (const [a, u] of links) assoc(a, u);
  rel("04", "04a", "include"); rel("18", "04", "extend"); rel("05a", "05", "extend"); rel("07", "07a", "include");
  rel("08a", "08", "extend"); rel("11", "11a", "include"); rel("11", "N", "include"); rel("09", "N", "include");
  for (const u of Object.values(uc)) {
    s += `<ellipse cx="${u.x}" cy="${u.y}" rx="${u.rx}" ry="${RY}" fill="#eef4f1" stroke="#0b5d45" stroke-width="1.8"/>`;
    const words = u.label.split(" "); const lines = []; let cur = "";
    for (const w of words) { if ((cur + " " + w).trim().length > (u.rx > 130 ? 27 : 22) && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
    lines.push(cur);
    lines.forEach((l, i) => { s += `<text x="${u.x}" y="${u.y + 5 + (i - (lines.length - 1) / 2) * 16}" text-anchor="middle" font-size="14" fill="#10261d">${esc(l)}</text>`; });
  }
  for (const A of Object.values(act)) {
    const c = A.ext ? "#5b6560" : "#0b5d45", x = A.x, y = A.y - 24;
    s += `<g stroke="${c}" stroke-width="2.2" fill="none"><circle cx="${x}" cy="${y}" r="8"/><path d="M${x} ${y + 8}V${y + 30}M${x - 14} ${y + 16}H${x + 14}M${x} ${y + 30}L${x - 12} ${y + 48}M${x} ${y + 30}L${x + 12} ${y + 48}"/></g>`;
    const words = A.label.split(" "); const lines = []; let cur = "";
    for (const w of words) { if ((cur + " " + w).trim().length > 15 && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
    lines.push(cur);
    lines.forEach((l, i) => { s += `<text x="${x}" y="${y + 66 + i * 16}" text-anchor="middle" font-size="14" font-weight="600" fill="#10261d">${esc(l)}</text>`; });
  }
  s += `</svg>`;
  return s;
}
