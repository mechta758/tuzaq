/* Тұзақ — веб-панель оператора МВД. Без библиотек; данные с /api/*, обновление раз в 2–3 секунды. */
(function () {
  "use strict";

  // ---------- тексты RU / KZ ----------
  var T = {
    ru: {
      title: "Пульт оператора", stand: "Учебный стенд · концепт для МВД РК", demo: "ДЕМО-ДАННЫЕ",
      logout: "Выйти", budget: "Ответов Айгерим сегодня",
      navCases: "Заявки", navAnalytics: "Аналитика", navJournal: "Журнал действий",
      kTotal: "Всего заявок", kNew: "Новые", kWork: "В работе", kDone: "Завершены", kReq: "Реквизитов выявлено",
      kTotalSub: "от граждан через бот", kNewSub: "ждут решения оператора", kWorkSub: "агент ведёт переписку",
      kDoneSub: "с отчётом", kReqSub: "карты, телефоны, сайты, аккаунты",
      fAll: "Все", f_new: "Новые", f_in_work: "В работе", f_done: "Завершённые", f_rejected: "Отклонённые",
      st_new: "Новая", st_in_work: "В работе", st_done: "Завершена", st_rejected: "Отклонена",
      v_scam: "▲ Мошенничество", v_suspicious: "● Подозрительно", v_legit: "Безопасно", v_no_signs: "Нет признаков",
      ticket: function (id) { return "Заявка №" + id; },
      noTickets: "Заявок нет", choose: "Выберите заявку слева",
      received: "Получена", verdict: "Оценка бота", scheme: "Схема",
      citizenMsg: "Сообщение гражданина (передано анонимно)", contacts: "Контакты из сообщения", none: "не найдены",
      decision: "Решение оператора", actorLabel: "Кому пишет Айгерим", actorAuto: "Аккаунт из заявки (автоматически)",
      launch: "▶ Запустить Айгерим", reject: "Отклонить",
      humanNote: "Агент действует только после решения оператора: отвечает собеседнику, не предлагает правонарушение первым и не передаёт никаких данных.",
      chat: "Переписка агента", scammer: "Собеседник", agent: "Айгерим · ИИ-агент",
      typing: "Айгерим печатает…", waiting: "Ждём ответа собеседника…", noMsgs: "Сообщений пока нет",
      makeReport: "📋 Сформировать отчёт", stop: "⏹ Завершить дело",
      report: "Отчёт агента", flags: "Признаки", turns: "Реплик собеседника",
      cards: "Карты (маска)", phones: "Телефоны (маска)", ibans: "IBAN (маска)", domains: "Сайты",
      tg: "Telegram-аккаунты и каналы",
      antifraud: "✓ Реквизиты переданы в Антифрод-центр НБРК для приостановки операций (симуляция)",
      masked: "Полные номера не хранятся — только маска и хеш для сверки дел.",
      related: "Связанные дела: совпадают реквизиты", noRelated: "Совпадений с другими делами нет",
      common: function (n) { return n + " совп."; },
      history: "История дела",
      chSchemes: "Заявки по схемам", chDays: "Заявки за 7 дней", chReq: "Выявленные реквизиты",
      tableView: "Таблица", chartView: "Диаграмма", count: "Заявок", day: "День",
      export: "⬇ Выгрузить CSV",
      jTime: "Время", jWho: "Кто", jAction: "Действие", jTicket: "Заявка", jDetail: "Детали",
      who_citizen: "Гражданин", who_panel: "Оператор (панель)", who_tg: "Оператор (Telegram)", who_actor: "Участник стенда",
      a_ticket_created: "Гражданин передал заявку", a_launched: "Запущен агент Айгерим", a_rejected: "Заявка отклонена",
      a_report: "Сформирован отчёт", a_stopped: "Дело завершено", a_actor_registered: "Зарегистрирован участник стенда",
      a_login: "Вход в панель", a_export: "Выгрузка CSV",
      reqN: function (n) { return "реквизитов: " + n; },
      e_not_new: "Заявка уже в работе или закрыта",
      e_no_actors: "Нет зарегистрированных участников: «мошенник» должен нажать /start в боте Айгерим",
      e_pick_actor: "Аккаунт из заявки не найден — выберите, кому пишет Айгерим",
      e_agent_unavailable: "Агент недоступен: нет ключа API или исчерпан дневной лимит",
      e_send_failed: "Не получилось написать: проверьте, что «мошенник» нажал /start",
      e_no_messages: "Собеседник ещё ничего не написал", e_no_case: "Дело не найдено (сервис перезапускался?)",
      e_network: "Нет связи с сервером", done: "Готово", updated: "Обновлено",
      confirmReject: "Отклонить заявку? Агент по ней не будет запущен.",
      confirmStop: "Завершить дело? Айгерим перестанет отвечать собеседнику.",
      confirmConsent: "Согласие прокурора получено (симуляция), срок до 30 дней. Запустить агента?",
      e_consent_required: "Нужно согласие прокурора (симуляция)"
    },
    kz: {
      title: "Оператор пульті", stand: "Оқу стенді · ҚР ІІМ-ге арналған тұжырымдама", demo: "ДЕМО-ДЕРЕКТЕР",
      logout: "Шығу", budget: "Айгеримнің бүгінгі жауаптары",
      navCases: "Өтінімдер", navAnalytics: "Талдау", navJournal: "Әрекеттер журналы",
      kTotal: "Барлық өтінім", kNew: "Жаңа", kWork: "Жұмыста", kDone: "Аяқталған", kReq: "Анықталған деректемелер",
      kTotalSub: "азаматтардан бот арқылы", kNewSub: "оператор шешімін күтуде", kWorkSub: "агент хат алмасып жатыр",
      kDoneSub: "есебімен", kReqSub: "карта, телефон, сайт, аккаунт",
      fAll: "Барлығы", f_new: "Жаңа", f_in_work: "Жұмыста", f_done: "Аяқталған", f_rejected: "Қабылданбаған",
      st_new: "Жаңа", st_in_work: "Жұмыста", st_done: "Аяқталды", st_rejected: "Қабылданбады",
      v_scam: "▲ Алаяқтық", v_suspicious: "● Күдікті", v_legit: "Қауіпсіз", v_no_signs: "Белгілері жоқ",
      ticket: function (id) { return "№" + id + " өтінім"; },
      noTickets: "Өтінімдер жоқ", choose: "Сол жақтан өтінімді таңдаңыз",
      received: "Түскен уақыты", verdict: "Боттың бағасы", scheme: "Схема",
      citizenMsg: "Азаматтың хабарламасы (анонимді жіберілген)", contacts: "Хабарламадағы байланыстар", none: "табылмады",
      decision: "Оператордың шешімі", actorLabel: "Айгерим кімге жазады", actorAuto: "Өтінімдегі аккаунт (автоматты түрде)",
      launch: "▶ Айгеримді іске қосу", reject: "Қабылдамау",
      humanNote: "Агент тек оператор шешім қабылдағаннан кейін әрекет етеді: әңгімелесушіге жауап береді, құқық бұзушылықты бірінші ұсынбайды және ешқандай дерек бермейді.",
      chat: "Агенттің хат алмасуы", scammer: "Әңгімелесуші", agent: "Айгерим · ЖИ-агент",
      typing: "Айгерим жазып жатыр…", waiting: "Әңгімелесушінің жауабын күтеміз…", noMsgs: "Әзірге хабарлама жоқ",
      makeReport: "📋 Есеп жасау", stop: "⏹ Істі аяқтау",
      report: "Агенттің есебі", flags: "Белгілер", turns: "Әңгімелесуші хабарламалары",
      cards: "Карталар (маска)", phones: "Телефондар (маска)", ibans: "IBAN (маска)", domains: "Сайттар",
      tg: "Telegram аккаунттары мен арналары",
      antifraud: "✓ Деректемелер операцияларды тоқтата тұру үшін ҚРҰБ Антифрод-орталығына жіберілді (симуляция)",
      masked: "Толық нөмірлер сақталмайды — істерді салыстыру үшін тек маска мен хеш.",
      related: "Байланысты істер: деректемелер сәйкес", noRelated: "Басқа істермен сәйкестік жоқ",
      common: function (n) { return n + " сәйкес."; },
      history: "Іс тарихы",
      chSchemes: "Схемалар бойынша өтінімдер", chDays: "Соңғы 7 күндегі өтінімдер", chReq: "Анықталған деректемелер",
      tableView: "Кесте", chartView: "Диаграмма", count: "Өтінім", day: "Күн",
      export: "⬇ CSV жүктеу",
      jTime: "Уақыт", jWho: "Кім", jAction: "Әрекет", jTicket: "Өтінім", jDetail: "Толығырақ",
      who_citizen: "Азамат", who_panel: "Оператор (панель)", who_tg: "Оператор (Telegram)", who_actor: "Стенд қатысушысы",
      a_ticket_created: "Азамат өтінім жіберді", a_launched: "Айгерим агенті іске қосылды", a_rejected: "Өтінім қабылданбады",
      a_report: "Есеп жасалды", a_stopped: "Іс аяқталды", a_actor_registered: "Стенд қатысушысы тіркелді",
      a_login: "Панельге кіру", a_export: "CSV жүктелді",
      reqN: function (n) { return "деректемелер: " + n; },
      e_not_new: "Өтінім жұмыста немесе жабылған",
      e_no_actors: "Тіркелген қатысушы жоқ: «алаяқ» Айгерим ботында /start басуы керек",
      e_pick_actor: "Өтінімдегі аккаунт табылмады — Айгерим кімге жазатынын таңдаңыз",
      e_agent_unavailable: "Агент қолжетімсіз: API кілті жоқ немесе күндік лимит бітті",
      e_send_failed: "Жазу мүмкін болмады: «алаяқ» /start басқанын тексеріңіз",
      e_no_messages: "Әңгімелесуші әлі ештеңе жазған жоқ", e_no_case: "Іс табылмады (сервис қайта іске қосылды ма?)",
      e_network: "Сервермен байланыс жоқ", done: "Дайын", updated: "Жаңартылды",
      confirmReject: "Өтінімді қабылдамау керек пе? Ол бойынша агент іске қосылмайды.",
      confirmStop: "Істі аяқтау керек пе? Айгерим әңгімелесушіге жауап беруді тоқтатады.",
      confirmConsent: "Прокурордың келісімі алынды (симуляция), мерзімі 30 күнге дейін. Агентті іске қосу керек пе?",
      e_consent_required: "Прокурордың келісімі қажет (симуляция)"
    }
  };

  var lang = "ru";
  try { lang = localStorage.getItem("tz_lang") || "ru"; } catch (e) {}
  if (!T[lang]) lang = "ru";

  var S = {
    labels: null, state: null, view: "cases", filter: "all", selected: null,
    detail: null, detailKey: "", lastMsgId: 0, busy: false, tableView: { schemes: false, days: false }
  };

  function t(k) { var v = T[lang][k]; return v === undefined ? k : v; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function schemeLabel(id) { return (S.labels && S.labels.schemes[lang][id]) || id; }
  function flagLabel(id) { return (S.labels && S.labels.flags[lang][id]) || id; }
  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  function fmtClock(iso) { return iso ? iso.slice(11, 16) : ""; }
  function statusBadge(s) { return '<span class="status st-' + esc(s) + '"><span class="dot"></span>' + esc(t("st_" + s)) + "</span>"; }
  function verdictBadge(v) { return '<span class="verdict v-' + esc(v) + '">' + esc(t("v_" + v)) + "</span>"; }

  // ---------- сеть ----------
  function api(path, body) {
    var opt = body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json", "X-Tuzaq": "1" }, body: JSON.stringify(body)
    };
    opt.credentials = "same-origin";
    return fetch(path, opt).then(function (r) {
      if (r.status === 401) { location.href = "/login"; throw new Error("auth"); }
      return r.json();
    });
  }

  function toast(msg, isErr) {
    var el = $("toast");
    el.textContent = msg; el.className = "toast" + (isErr ? " err" : ""); el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.hidden = true; }, isErr ? 5000 : 2200);
  }

  // ---------- статические подписи ----------
  function applyStatic() {
    document.documentElement.lang = lang === "kz" ? "kk" : "ru";
    document.querySelectorAll("[data-t]").forEach(function (el) { el.textContent = t(el.getAttribute("data-t")); });
    document.querySelectorAll(".lang-btn").forEach(function (b) { b.classList.toggle("active", b.dataset.lang === lang); });
    $("demoBadge").hidden = !(S.labels && S.labels.demo);
  }

  // ---------- KPI и шапка ----------
  function renderTop() {
    var st = S.state.stats, b = S.state.budget;
    var tiles = [
      [t("kTotal"), st.total, t("kTotalSub")],
      [t("kNew"), st.by_status["new"], t("kNewSub")],
      [t("kWork"), st.by_status.in_work, t("kWorkSub")],
      [t("kDone"), st.by_status.done, t("kDoneSub")],
      [t("kReq"), st.requisites_total, t("kReqSub")]
    ];
    $("kpis").innerHTML = tiles.map(function (x) {
      return '<div class="kpi"><div class="kpi-label">' + esc(x[0]) + '</div><div class="kpi-value">' + esc(x[1]) +
        '</div><div class="kpi-sub">' + esc(x[2]) + "</div></div>";
    }).join("");
    $("budget").innerHTML = esc(t("budget")) + "<br><b>" + esc(b.used) + "</b> / " + esc(b.limit);
    $("updated").textContent = t("updated") + " " + fmtClock(S.state.now);
  }

  // ---------- список заявок ----------
  function renderList() {
    var st = S.state.stats.by_status;
    var opts = [["all", t("fAll"), S.state.stats.total]].concat(
      ["new", "in_work", "done", "rejected"].map(function (s) { return [s, t("f_" + s), st[s]]; }));
    $("filters").innerHTML = opts.map(function (o) {
      return '<button type="button" class="chip-filter' + (S.filter === o[0] ? " active" : "") + '" data-filter="' + o[0] +
        '">' + esc(o[1]) + '<span class="n">' + esc(o[2]) + "</span></button>";
    }).join("");
    var list = S.state.tickets.filter(function (x) { return S.filter === "all" || x.status === S.filter; });
    if (!list.length) { $("ticketList").innerHTML = '<li class="empty">' + esc(t("noTickets")) + "</li>"; return; }
    $("ticketList").innerHTML = list.map(function (x) {
      return '<li class="ticket' + (x.id === S.selected ? " selected" : "") + '" data-id="' + x.id + '" tabindex="0">' +
        '<div class="ticket-head"><span class="ticket-id">' + esc(t("ticket")(x.id)) + "</span>" + statusBadge(x.status) +
        '<span class="ticket-time">' + esc(fmtTime(x.created)) + "</span></div>" +
        '<div class="ticket-scheme">' + verdictBadge(x.verdict) + " · " + esc(schemeLabel(x.scheme)) + "</div>" +
        '<div class="ticket-preview">' + esc(x.preview) + "</div></li>";
    }).join("");
  }

  // ---------- карточка заявки ----------
  function msgHtml(m) {
    var who = m.role === "agent" ? t("agent") : t("scammer");
    return '<div class="msg ' + (m.role === "agent" ? "agent" : "scammer") + '"><div class="msg-who">' + esc(who) +
      '<span class="msg-time">' + esc(fmtClock(m.ts)) + "</span></div>" + esc(m.text) + "</div>";
  }

  function reqBlock(title, vals) {
    return '<div class="req-block"><div class="req-title">' + esc(title) + "</div>" +
      (vals && vals.length ? '<div class="chips">' + vals.map(function (v) { return '<span class="chip">' + esc(v) + "</span>"; }).join("") + "</div>"
        : '<span class="req-empty">—</span>') + "</div>";
  }

  function auditText(a) {
    var who = a.who.indexOf("tg:") === 0 ? t("who_tg") : t("who_" + a.who);
    var detail = a.action === "report" && a.detail ? t("reqN")(a.detail) :
      (a.action === "ticket_created" ? schemeLabel(a.detail) : a.detail || "");
    return { who: who, action: t("a_" + a.action), detail: detail };
  }

  function renderDetail(force) {
    var box = $("detail");
    if (!S.selected || !S.detail) {
      box.innerHTML = '<div class="card empty">' + esc(t("choose")) + "</div>";
      S.detailKey = ""; return;
    }
    var d = S.detail, tk = d.ticket, r = tk.report_data;
    var key = [tk.id, tk.status, !!r, lang, S.state.actors.length].join("|");
    if (key === S.detailKey && !force) { updateLive(); return; }
    S.detailKey = key;
    var keepActor = $("actorSel") ? $("actorSel").value : "";

    var h = '<div class="card"><div class="detail-head"><h2>' + esc(t("ticket")(tk.id)) + "</h2>" + statusBadge(tk.status) +
      verdictBadge(tk.verdict) + "</div>" +
      '<div class="detail-meta"><div><div class="meta-label">' + esc(t("received")) + '</div><div class="meta-value">' +
      esc(fmtTime(tk.created)) + '</div></div><div><div class="meta-label">' + esc(t("scheme")) + '</div><div class="meta-value">' +
      esc(schemeLabel(tk.scheme)) + '</div></div><div><div class="meta-label">' + esc(t("contacts")) + '</div><div class="meta-value">' +
      (tk.contacts.length ? '<span class="chips">' + tk.contacts.map(function (c) { return '<span class="chip">' + esc(c) + "</span>"; }).join("") + "</span>"
        : esc(t("none"))) + "</div></div></div></div>";

    var citizen = '<div class="card"><h3>' + esc(t("citizenMsg")) + '</h3><div class="quote">' + esc(tk.text) + "</div></div>";
    if (tk.status !== "in_work") h += citizen;  // в работе сначала переписка, сообщение гражданина — ниже

    if (tk.status === "new") {
      var actors = S.state.actors;
      h += '<div class="card"><h3>' + esc(t("decision")) + '</h3><div class="actions"><div class="field"><label for="actorSel">' +
        esc(t("actorLabel")) + '</label><select id="actorSel"><option value="">' + esc(t("actorAuto")) + "</option>" +
        actors.map(function (a) {
          return '<option value="' + esc(a.chat_id) + '">' + esc(a.name) + (a.username ? " @" + esc(a.username) : "") + "</option>";
        }).join("") + '</select></div><button type="button" class="btn btn-primary" data-act="launch">' + esc(t("launch")) +
        '</button><button type="button" class="btn btn-danger" data-act="reject">' + esc(t("reject")) + "</button></div>" +
        '<div class="note"><span class="note-icon">i</span><span>' + esc(t("humanNote")) + "</span></div></div>";
    }

    if (tk.status !== "new" && tk.status !== "rejected") {
      h += '<div class="card"><h3>' + esc(t("chat")) + '</h3><div class="chat" id="chat"></div><div class="typing" id="typing"></div>' +
        (d.case ? '<div class="chat-actions"><button type="button" class="btn btn-primary" data-act="report">' + esc(t("makeReport")) +
          '</button><button type="button" class="btn btn-danger" data-act="stop">' + esc(t("stop")) + "</button></div>" : "") +
        "</div>";
    }
    if (tk.status === "in_work") h += citizen;

    if (r) {
      h += '<div class="card"><h3>' + esc(t("report")) + "</h3>" +
        '<div class="detail-meta"><div><div class="meta-label">' + esc(t("scheme")) + '</div><div class="meta-value">' + esc(schemeLabel(r.scheme)) +
        '</div></div><div><div class="meta-label">' + esc(t("turns")) + '</div><div class="meta-value">' + esc(r.turns) +
        '</div></div><div><div class="meta-label">' + esc(t("scammer")) + '</div><div class="meta-value">' + esc(r.actor) + "</div></div></div>" +
        '<div class="flags-box"><div class="meta-label">' + esc(t("flags")) + '</div><ul class="flags">' +
        (r.flags.length ? r.flags.map(function (f) { return "<li>" + esc(flagLabel(f)) + "</li>"; }).join("") : "<li>—</li>") + "</ul></div>" +
        '<div class="report-grid">' + reqBlock(t("cards"), r.cards) + reqBlock(t("phones"), r.phones) + reqBlock(t("ibans"), r.ibans) +
        reqBlock(t("domains"), (r.domains || []).map(function (x) { return x.replace(/\./g, "[.]"); })) +
        reqBlock(t("tg"), (r.usernames || []).concat(r.tme || [])) +
        '<div class="req-block"><div class="req-title">' + esc(t("related")) + '</div><div id="related"></div></div></div>' +
        '<p class="muted small">' + esc(t("masked")) + "</p>" +
        (r.antifraud_sent ? '<div class="antifraud">' + esc(t("antifraud")) + "</div>" : "") + "</div>";
    }

    h += '<div class="card"><h3>' + esc(t("history")) + '</h3><ul class="mini-audit" id="caseAudit"></ul></div>';
    box.innerHTML = h;
    if (keepActor && $("actorSel")) $("actorSel").value = keepActor;
    S.lastMsgId = 0;
    if ($("chat")) $("chat").innerHTML = "";
    updateLive();
  }

  function updateLive() {
    var d = S.detail;
    var chat = $("chat");
    if (chat) {
      var fresh = d.messages.filter(function (m) { return m.id > S.lastMsgId; });
      if (!S.lastMsgId && !d.messages.length) chat.innerHTML = '<div class="empty">' + esc(t("noMsgs")) + "</div>";
      if (fresh.length) {
        if (!S.lastMsgId) chat.innerHTML = "";
        var nearBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 80;
        chat.insertAdjacentHTML("beforeend", fresh.map(msgHtml).join(""));
        S.lastMsgId = fresh[fresh.length - 1].id;
        if (nearBottom || fresh.length === d.messages.length) chat.scrollTop = chat.scrollHeight;
      }
      var typing = $("typing");
      if (d.case) {
        var last = d.messages[d.messages.length - 1];
        typing.textContent = d.case.typing ? t("typing") : (last && last.role === "agent" ? t("waiting") : "");
      } else { typing.textContent = ""; }
    }
    var rel = $("related");
    if (rel) {
      rel.innerHTML = d.related.length ? '<div class="chips">' + d.related.map(function (x) {
        return '<button type="button" class="chip chip-link" data-open="' + x.id + '">' + esc(t("ticket")(x.id)) + " · " +
          esc(t("common")(x.common)) + "</button>";
      }).join("") + "</div>" : '<span class="req-empty">' + esc(t("noRelated")) + "</span>";
    }
    var au = $("caseAudit");
    if (au) {
      au.innerHTML = d.audit.map(function (a) {
        var x = auditText(a);
        return "<li><time>" + esc(fmtTime(a.ts)) + "</time><span><b>" + esc(x.action) + "</b> · " + esc(x.who) +
          (x.detail ? " · " + esc(x.detail) : "") + "</span></li>";
      }).join("");
    }
  }

  // ---------- аналитика ----------
  function renderAnalytics() {
    var st = S.state.stats;
    var schemes = st.by_scheme, max1 = Math.max.apply(null, schemes.map(function (x) { return x[1]; }).concat([1]));
    var schemesHtml = S.tableView.schemes ?
      '<table class="table"><thead><tr><th>' + esc(t("scheme")) + "</th><th>" + esc(t("count")) + "</th></tr></thead><tbody>" +
      schemes.map(function (x) { return "<tr><td>" + esc(schemeLabel(x[0])) + "</td><td>" + x[1] + "</td></tr>"; }).join("") + "</tbody></table>" :
      schemes.map(function (x) {
        return '<div class="hbar-row" data-tip="' + esc(schemeLabel(x[0]) + ": " + x[1]) + '"><span class="hbar-label">' + esc(schemeLabel(x[0])) +
          '</span><span class="hbar-track"><span class="hbar" data-w="' + (x[1] / max1 * 100).toFixed(1) + '"></span></span><span class="hbar-val">' +
          x[1] + "</span></div>";
      }).join("") || '<div class="empty">' + esc(t("noTickets")) + "</div>";

    var days = st.per_day, max2 = Math.max.apply(null, days.map(function (x) { return x[1]; }).concat([1]));
    var dayLbl = function (iso) { return iso.slice(8, 10) + "." + iso.slice(5, 7); };
    var daysHtml = S.tableView.days ?
      '<table class="table"><thead><tr><th>' + esc(t("day")) + "</th><th>" + esc(t("count")) + "</th></tr></thead><tbody>" +
      days.map(function (x) { return "<tr><td>" + dayLbl(x[0]) + "</td><td>" + x[1] + "</td></tr>"; }).join("") + "</tbody></table>" :
      '<div class="vbars">' + days.map(function (x) {
        return '<div class="vbar-col" data-tip="' + esc(dayLbl(x[0]) + ": " + x[1]) + '"><span class="vbar-val">' + (x[1] || "") +
          '</span><span class="vbar" data-h="' + (x[1] / max2 * 85).toFixed(1) + '"></span></div>';
      }).join("") + '</div><div class="vbar-labels">' + days.map(function (x) { return "<span>" + dayLbl(x[0]) + "</span>"; }).join("") + "</div>";

    var rq = st.requisites;
    var tiles = [["cards", rq.cards], ["phones", rq.phones], ["ibans", rq.ibans], ["domains", rq.domains],
      ["tg", (rq.usernames || 0) + (rq.tme || 0)]];
    var toggle = function (k) {
      return '<button type="button" class="link-btn" data-toggle="' + k + '">' + esc(S.tableView[k] ? t("chartView") : t("tableView")) + "</button>";
    };
    $("view-analytics").innerHTML =
      '<div class="card chart-card"><div class="card-head"><h3>' + esc(t("chSchemes")) + "</h3>" + toggle("schemes") + "</div>" + schemesHtml + "</div>" +
      '<div><div class="card chart-card"><div class="card-head"><h3>' + esc(t("chDays")) + "</h3>" + toggle("days") + "</div>" + daysHtml + "</div>" +
      '<div class="card chart-card"><div class="card-head"><h3>' +
      esc(t("chReq")) + '</h3><a class="btn" href="/api/export.csv">' + esc(t("export")) + '</a></div><div class="req-tiles">' +
      tiles.map(function (x) { return '<div class="req-tile"><b>' + (x[1] || 0) + "</b>" + esc(t(x[0])) + "</div>"; }).join("") +
      '</div><p class="muted small">' + esc(t("masked")) + "</p></div></div>";
    // размеры столбиков задаём через CSSOM: политика CSP запрещает inline-стили
    document.querySelectorAll("#view-analytics [data-w]").forEach(function (el) { el.style.width = el.dataset.w + "%"; });
    document.querySelectorAll("#view-analytics [data-h]").forEach(function (el) { el.style.height = el.dataset.h + "%"; });
  }

  // ---------- журнал ----------
  function renderJournal() {
    $("view-journal").innerHTML = '<div class="card"><table class="table"><thead><tr><th>' + esc(t("jTime")) + "</th><th>" + esc(t("jWho")) +
      "</th><th>" + esc(t("jAction")) + "</th><th>" + esc(t("jTicket")) + "</th><th>" + esc(t("jDetail")) + "</th></tr></thead><tbody>" +
      S.state.audit.map(function (a) {
        var x = auditText(a);
        return "<tr><td>" + esc(fmtTime(a.ts)) + "</td><td>" + esc(x.who) + "</td><td>" + esc(x.action) + "</td><td>" +
          (a.ticket_id ? '<button type="button" class="link-btn" data-open="' + a.ticket_id + '">№' + a.ticket_id + "</button>" : "—") +
          "</td><td>" + esc(x.detail) + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  function renderAll(force) {
    if (!S.state) return;
    applyStatic();
    renderTop();
    if (S.view === "cases") { renderList(); renderDetail(force); }
    if (S.view === "analytics") renderAnalytics();
    if (S.view === "journal") renderJournal();
  }

  // ---------- загрузка данных ----------
  function loadState() {
    return api("/api/state").then(function (st) {
      S.state = st;
      if (S.selected === null && st.tickets.length) {
        var firstNew = st.tickets.filter(function (x) { return x.status === "new" || x.status === "in_work"; })[0];
        S.selected = (firstNew || st.tickets[0]).id;
        return loadDetail().then(function () { renderAll(); });
      }
      renderAll();
    }).catch(function (e) { if (e.message !== "auth") toast(t("e_network"), true); });
  }

  function loadDetail() {
    if (!S.selected) return Promise.resolve();
    var id = S.selected;
    return api("/api/ticket/" + id).then(function (d) {
      if (id !== S.selected || d.error) return;
      S.detail = d;
    });
  }

  function select(id) {
    S.selected = id; S.detail = null; S.detailKey = ""; S.lastMsgId = 0;
    if (S.view !== "cases") switchView("cases");
    loadDetail().then(function () { renderAll(true); });
  }

  function switchView(v) {
    S.view = v;
    document.querySelectorAll(".tab").forEach(function (b) { b.classList.toggle("active", b.dataset.view === v); });
    ["cases", "analytics", "journal"].forEach(function (x) { $("view-" + x).hidden = x !== v; });
    renderAll(true);
  }

  function act(action) {
    if (S.busy || !S.selected) return;
    if (action === "reject" && !confirmBox(t("confirmReject"))) return;
    if (action === "stop" && !confirmBox(t("confirmStop"))) return;
    if (action === "launch" && !confirmBox(t("confirmConsent"))) return;
    var body = action === "launch" ? { prosecutor_consent: true, term_days: 30 } : {};
    if (action === "launch" && $("actorSel")) body.actor_chat_id = $("actorSel").value;
    S.busy = true;
    document.querySelectorAll("[data-act]").forEach(function (b) { b.disabled = true; });
    api("/api/ticket/" + S.selected + "/" + action, body).then(function (res) {
      if (res.ok) toast(t("done")); else toast(t("e_" + res.code), true);
      if (res.code === "pick_actor" && $("actorSel")) $("actorSel").focus();
    }).catch(function () { toast(t("e_network"), true); })
      .then(function () {
        S.busy = false;
        return Promise.all([loadState(), loadDetail()]);
      }).then(function () { renderAll(true); });
  }

  // Встроенные confirm() блокируют вкладку; на проекторе это выглядит как зависание. Делаем двойное нажатие.
  var pendingConfirm = null;
  function confirmBox(text) {
    var now = Date.now();
    if (pendingConfirm && pendingConfirm.text === text && now - pendingConfirm.at < 4000) { pendingConfirm = null; return true; }
    pendingConfirm = { text: text, at: now };
    toast(text + (lang === "kz" ? " Растау үшін қайта басыңыз." : " Нажмите ещё раз для подтверждения."), true);
    return false;
  }

  // ---------- события ----------
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-lang],[data-view],[data-filter],[data-id],[data-act],[data-open],[data-toggle]");
    if (!el) return;
    if (el.dataset.lang) {
      lang = el.dataset.lang;
      try { localStorage.setItem("tz_lang", lang); } catch (err) {}
      S.detailKey = ""; renderAll(true);
    } else if (el.dataset.view) switchView(el.dataset.view);
    else if (el.dataset.filter) { S.filter = el.dataset.filter; renderList(); }
    else if (el.dataset.act) act(el.dataset.act);
    else if (el.dataset.open) select(+el.dataset.open);
    else if (el.dataset.toggle) { S.tableView[el.dataset.toggle] = !S.tableView[el.dataset.toggle]; renderAnalytics(); }
    else if (el.dataset.id) select(+el.dataset.id);
  });
  document.addEventListener("keydown", function (e) {
    var li = e.target.closest && e.target.closest(".ticket");
    if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); select(+li.dataset.id); }
  });
  var tip = $("tooltip");
  document.addEventListener("mousemove", function (e) {
    var el = e.target.closest && e.target.closest("[data-tip]");
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.tip; tip.hidden = false;
    tip.style.left = (e.clientX + 14) + "px"; tip.style.top = (e.clientY + 14) + "px";
  });

  // ---------- старт ----------
  api("/api/labels").then(function (l) {
    S.labels = l; applyStatic();
    return loadState();
  });
  setInterval(function () { if (!S.busy) loadState(); }, 3000);
  setInterval(function () {
    if (!S.busy && S.view === "cases" && S.selected) loadDetail().then(function () { if (S.state) renderDetail(false); });
  }, 2000);
})();
