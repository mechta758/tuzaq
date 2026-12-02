(function () {
  var T = {
    ru: { title: "Пульт оператора", stand: "Учебный стенд · концепт для МВД РК", password: "Пароль",
          enter: "Войти", note: "Доступ только у команды проекта. Все действия записываются в журнал.",
          bad: "Неверный пароль", wait: "Слишком много попыток. Подождите 5 минут." },
    kz: { title: "Оператор пульті", stand: "Оқу стенді · ҚР ІІМ-ге арналған тұжырымдама", password: "Құпиясөз",
          enter: "Кіру", note: "Кіру тек жоба командасына рұқсат етілген. Барлық әрекет журналға жазылады.",
          bad: "Құпиясөз қате", wait: "Әрекет тым көп. 5 минут күтіңіз." }
  };
  var lang = "ru";
  try { lang = localStorage.getItem("tz_lang") || "ru"; } catch (e) {}
  var err = new URLSearchParams(location.search).get("e");

  function apply() {
    document.documentElement.lang = lang === "kz" ? "kk" : "ru";
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = T[lang][el.getAttribute("data-i18n")];
    });
    document.querySelectorAll(".lang-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === lang);
    });
    var box = document.getElementById("err");
    if (err === "bad" || err === "wait") { box.hidden = false; box.textContent = T[lang][err]; }
  }
  document.querySelectorAll(".lang-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      lang = b.getAttribute("data-lang");
      try { localStorage.setItem("tz_lang", lang); } catch (e) {}
      apply();
    });
  });
  apply();
})();
