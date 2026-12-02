# API бэкенда (backend/web.py) — текущая версия

База: тот же домен, что и панель. Авторизация — cookie `tz_session` (HttpOnly, SameSite=Strict) после входа.
Неавторизованный запрос к `/api/*` → `401 {"error":"auth"}`. Все POST к `/api/*` требуют заголовок `X-Tuzaq: 1`,
иначе `403 {"error":"csrf"}`. Реальные ответы — в `sample_api/`.

## Вход / выход
- `POST /login` — form-data `password` → 302 на `/` и cookie; ошибка → 302 на `/login?e=bad`; 5 неудачных попыток за 5 минут → `?e=wait`.
- `GET /logout` → удаляет сессию.
- `GET /health` → `ok`.

## GET /api/labels
`{ schemes: {ru: {id: label}, kz: {...}}, flags: {ru: {...}, kz: {...}}, demo: bool }` — подписи 28 схем и 15 признаков на двух языках.

## GET /api/state  (опрашивается раз в 3 с)
```
{
  stats: {
    total, by_status: {new, in_work, done, rejected},
    by_scheme: [[scheme_id, count], ...],
    requisites: {cards, phones, ibans, domains, usernames, tme}, requisites_total,
    per_day: [["YYYY-MM-DD", count] x 7]
  },
  tickets: [{id, created, verdict, scheme, status, contacts: [str], preview, requisites}],   // до 300, новые сверху
  actors: [{chat_id, name, username}],        // зарегистрированные «мошенники» стенда
  active: [{chat_id, ticket_id, actor, turns, typing, started}],   // активные диалоги агента
  budget: {used, limit},                     // ответов агента сегодня / лимит
  audit: [{id, ts, who, action, ticket_id, detail}],   // 60 последних
  now
}
```
- `verdict`: `scam` | `suspicious`. `status`: `new` | `in_work` | `done` | `rejected`.
- `who`: `citizen` | `panel` | `tg:<имя>` | `actor`.
- `action`: `ticket_created` (detail = scheme_id) | `launched` (detail = имя «мошенника») | `rejected` |
  `report` (detail = число реквизитов) | `stopped` | `actor_registered` | `login` | `export`.

## GET /api/ticket/{id}?after=<msgId>
```
{
  ticket: {id, created, verdict, scheme, text, contacts, status, target_chat, report_data|null},
  messages: [{id, ts, chat_id, ticket_id, role: "agent"|"scammer", text}],   // только id > after
  case: {chat_id, ticket_id, actor, turns, typing, started} | null,          // если агент активен
  related: [{id, common}],     // дела с совпадающими реквизитами
  audit: [...]                 // по этому делу
}
```
`report_data`: `{scheme, flags: [flag_id], turns, actor, started, finished, cards, card_hashes, phones, phone_hashes,
ibans, iban_hashes, domains, usernames, tme, antifraud_sent}` — номера только **маской**, хеши — для сверки дел.

## POST /api/ticket/{id}/{action}
`action` = `launch` (тело `{actor_chat_id?}`; без него — поиск по @username из заявки) | `reject` | `report` | `stop`.
Ответ: `{ok: bool, code}`; коды ошибок: `not_new`, `no_actors`, `pick_actor` (нужно выбрать, кому пишет агент),
`agent_unavailable`, `send_failed`, `no_messages`, `no_case`.
Отчёт можно делать во время переписки (статус остаётся `in_work`); дело закрывает `stop` (→ `done`).

## GET /api/export.csv
CSV (UTF-8 с BOM) по всем делам: только маски реквизитов, без текстов граждан. Действие пишется в журнал.

## Безопасность ответа
- Заголовки: CSP `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:`, X-Frame-Options DENY.
- `citizen_hash` и HTML-отчёт для Telegram в API не отдаются.

## Демо-режим
`python web.py --demo` — отдельная база `data/demo.db`, 7 вымышленных заявок, «мошенник» `@demo_recruiter`,
запуск по заявке №7 проигрывает готовую переписку (~25 с) с тестовой картой 4111 1111 1111 1111. Пароль `demo`.

## Доработки для нового пульта (декабрь 2026)
- `POST /api/auth` JSON `{password, operator}` → `{ok, token, operator, demo}` + cookie `tz_session`. Ошибки: `bad` (401),
  `operator_required` (400), `wait` (429). Мобильное приложение передаёт `Authorization: Bearer <token>`.
  Имя оператора пишется в журнал (`who`) вместо `panel`.
- `GET /api/me` → `{operator, demo}`; без входа — `operator: null` (без 401). `POST /api/logout`.
- `POST /api/ticket/{id}/launch` теперь требует `{prosecutor_consent: true, term_days: 1..30, actor_chat_id?}`,
  иначе `{ok:false, code:"consent_required"}`. При успехе в журнал пишется `consent` (detail = срок в днях) — симуляция.
- `GET /api/audit?limit=N` (до 2000) — журнал целиком.
- `GET /api/export.json?format=csv|xlsx` → `{rows}` — те же строки, что в CSV (только маски); фильтры применяет фронтенд,
  при `format` действие `export` пишется в журнал.
- `GET /api/graph` → `{nodes, edges}` — дела с отчётом и их реквизиты (маски), id реквизита — хеш.
- Новый фронтенд отдаётся на `/` (SPA из `web/app`), вход нового приложения — `/signin`, старая панель — `/classic`
  (её форма входа по-прежнему `/login`).
- CSP: для страниц нового приложения `style-src 'self' 'unsafe-inline'` (React Native Web и анимации вставляют стили
  во время работы); `script-src 'self'` везде, для API и старой панели CSP не менялась.
- В демо-режиме (`--demo`) разрешён CORS для `http://localhost:*` (разработка на порту 8081).

## Правки 02.12.2026 (раздел 11 ТЗ)
- `GET /api/schemes` → `{schemes: [{id, label: {ru, kz}, hint, what, do: [...], law|null}]}` — «Справочник схем»:
  тексты бота из `schemes.py` как есть (на русском, без `none`). Казахский перевод текстов — во фронтенде
  (`app/src/lib/schemeTextsKz.ts`, помечен «проверить»), юридическая строка `law` не переводится.
- Демо: маски в отчёте — как в `rules.py` (карта `4111 11** **** 1111`, телефон `+7 700 *** 00 00`);
  `started` отчёта = время запуска, у засеянных дел — через час после заявки, переписка 20 минут.

## Режимы запуска агента (раздел 12 ТЗ, 02.12.2026 вечер)
- `POST /api/ticket/{id}/launch` принимает `mode`: `"reply"` — отклик: Айгерим первой пишет нейтральный отклик на
  объявление из заявки (без денег, карт и сути схемы); `"wait"` — ожидание: агент молчит, пока вербовщик не напишет сам.
  Без `mode` — `reply`; другое значение — `{ok:false, code:"bad_mode"}`.
- В журнале `launched.detail` = «имя · отклик на объявление» или «имя · ожидание сообщения» (метки — `hub.LAUNCH_MODES`).
  Фронтенд берёт режим дела из журнала и показывает его в карточке дела, таймлайне и PDF-справке.
- Запуск кнопкой из Telegram-пульта (без `mode`) — режим из `AGENT_FIRST_MESSAGE` в `.env` (по умолчанию `wait`).
- Демо: `reply` — первое сообщение от агента; `wait` — через ~6 с первым пишет «вербовщик».
