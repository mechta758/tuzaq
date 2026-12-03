"""Тұзақ: веб-панель оператора МВД (русский + казахский).

Работает в одном процессе с ботами (run.py) и читает ту же базу data/tuzaq.db.
Вход по паролю из переменной PANEL_PASSWORD. Без неё панель не запускается.

Отдельный демо-режим без Telegram и без API (для скриншотов и как запасной показ):
    python web.py --demo
Он использует отдельную базу data/demo.db с вымышленными данными и сценарием переписки.
"""
import asyncio
import csv
import hmac
import hashlib
import io
import json
import logging
import os
import re
import secrets
import sys
import time
from datetime import datetime, timedelta

DEMO = "--demo" in sys.argv
if DEMO:  # отдельная база, чтобы демо никогда не смешалось с настоящими заявками
    os.environ["TUZAQ_DB"] = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "demo.db")

from aiohttp import web  # noqa: E402
from dotenv import load_dotenv  # noqa: E402

import hub  # noqa: E402
from labels_kz import FLAGS_KZ, SCHEME_LABELS_KZ  # noqa: E402
from schemes import FLAGS, SCHEME_HINTS, SCHEME_LABELS, SCHEME_TEXTS  # noqa: E402

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
log = logging.getLogger("panel")
STATIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")
APP_DIR = os.path.join(STATIC, "app")      # собранный фронтенд Expo (npx expo export) — отдаётся на /
DEV_CORS = DEMO or os.getenv("TUZAQ_DEV_CORS") == "1"   # CORS только для http://localhost:* при разработке
LOCAL_ORIGIN = re.compile(r"^http://(localhost|127\.0\.0\.1)(:\d+)?$")
PASSWORD = os.getenv("PANEL_PASSWORD", "").strip() or ("demo" if DEMO else "")
SESSION_HOURS = 12
COOKIE = "tz_session"

sessions: dict[str, dict] = {}            # токен -> {"exp": срок, "operator": имя оператора}
attempts: dict[str, list[float]] = {}     # IP -> время неудачных попыток входа


# ---------- действия: настоящий агент или демо-сценарий ----------

class RealOps:
    """Обёртка над agent.py: те же действия, что у кнопок Telegram-пульта."""

    def __init__(self):
        import agent
        self.a = agent

    def _chat(self, tid: int):
        cid, d = self.a.dialog_for_ticket(tid)
        if cid is None:
            t = hub.get_ticket(tid)
            cid = t["target_chat"] if t else None
        return cid

    async def launch(self, tid, who, actor_chat_id, mode="reply"):
        return await self.a.op_launch(tid, who, actor_chat_id, mode)

    async def reject(self, tid, who):
        return self.a.op_reject(tid, who)

    async def report(self, tid, who):
        cid = self._chat(tid)
        return await self.a.op_report(cid, who) if cid else (False, "no_case")

    async def stop(self, tid, who):
        cid = self._chat(tid)
        return self.a.op_stop(cid, who) if cid else (False, "no_case")

    def active(self):
        return self.a.active_cases()

    def budget(self):
        return self.a.budget()


# Режимы запуска — как MODES / MODE_RU в agent.py (agent в демо не импортируем: он требует ключи).
MODES = ("reply", "wait")
MODE_RU = {"reply": "отклик на объявление", "wait": "ожидание сообщения"}

DEMO_ACTOR = {"chat_id": 1001, "username": "demo_recruiter", "name": "Сандугаш (роль вербовщика)"}
# Вымышленная переписка, все реквизиты тестовые. Схему (и реквизиты) всегда первым излагает вербовщик.
_DEMO_TAIL = [
    ("agent", "ой а это законно? мне мама сказала осторожно быть 😅 куда переводить?"),
    ("scammer", "Всё законно, мы платёжный агент. Переводи на карту 4111 1111 1111 1111, получатель Ерлан"),
    ("agent", "щас запишу… а если что то пойдёт не так кому писать?"),
    ("scammer", "Пиши куратору @demo_curator или в канал t.me/demo_payjob, номер для связи +7 700 000 00 00"),
    ("agent", "рахмет, карта у мамы, вечером всё сделаю, а сколько в день примерно выходит?"),
]
DEMO_SCRIPTS = {
    # отклик: Айгерим первой пишет нейтральный отклик на объявление — без денег, карт и сути схемы
    "reply": [
        ("agent", "здравствуйте, я по объявлению про подработку) ещё актуально?"),
        ("scammer", "Привет! Да, работа простая: на твою карту приходят деньги, ты переводишь дальше и оставляешь 3%"),
    ] + _DEMO_TAIL,
    # ожидание: агент молчит, первым пишет «вербовщик» (контакт агента размещён в чатах вакансий)
    "wait": [
        ("scammer", "Привет! Ищешь подработку? 25–30 тысяч в день, только телефон и карта нужны"),
        ("agent", "здравствуйте) да ищу, а что надо делать?"),
        ("scammer", "Работа простая: на твою карту приходят деньги, ты переводишь дальше и оставляешь 3%"),
    ] + _DEMO_TAIL,
}


class DemoOps:
    """Демо: без Telegram и без API. Айгерим «пишет» по готовому сценарию."""

    def __init__(self):
        self.cases: dict[int, dict] = {}  # ticket_id -> {"step", "typing", "started"}

    async def _play(self, tid):
        c = self.cases[tid]
        script = DEMO_SCRIPTS[c["mode"]]
        while c["step"] < len(script) and c.get("active", True):
            role, text = script[c["step"]]
            if role == "scammer":
                # в режиме ожидания первое сообщение вербовщика приходит не сразу — видно, что агент ждёт
                await asyncio.sleep(6.0 if c["step"] == 0 else 3.5)
            else:
                c["typing"] = True
                await asyncio.sleep(2.5)
            if not c.get("active", True):
                break
            hub.add_message(DEMO_ACTOR["chat_id"], tid, role, text)
            c["step"] += 1
            c["typing"] = False

    async def launch(self, tid, who, actor_chat_id, mode="reply"):
        t = hub.get_ticket(tid)
        if not t or t["status"] != "new":
            return False, "not_new"
        mode = mode if mode in MODES else "reply"
        hub.update_ticket(tid, status="in_work", target_chat=DEMO_ACTOR["chat_id"])
        hub.log_action(who, "launched", tid, f"{DEMO_ACTOR['name']} · {MODE_RU[mode]}")
        self.cases[tid] = {"step": 0, "typing": False, "mode": mode,
                           "started": datetime.now().isoformat(timespec="seconds")}  # реальное время запуска
        asyncio.create_task(self._play(tid))
        return True, "ok"

    async def reject(self, tid, who):
        t = hub.get_ticket(tid)
        if not t or t["status"] != "new":
            return False, "not_new"
        hub.update_ticket(tid, status="rejected")
        hub.log_action(who, "rejected", tid)
        return True, "ok"

    async def report(self, tid, who):
        msgs = [m for m in hub.list_messages(tid) if m["role"] == "scammer"]
        if not msgs:
            return False, "no_messages"
        started = self.cases.get(tid, {}).get("started") or msgs[0]["ts"]
        data = demo_report(len(msgs), started, datetime.now().isoformat(timespec="seconds"))
        active = self.cases.get(tid, {}).get("active", True) and tid in self.cases
        hub.update_ticket(tid, status="in_work" if active else "done", report_data=data)
        hub.log_action(who, "report", tid, str(sum(len(data[k]) for k in hub.REQ_KEYS)))
        return True, "ok"

    async def stop(self, tid, who):
        c = self.cases.get(tid)
        if not c:
            return False, "no_case"
        c["active"] = False
        c["typing"] = False
        t = hub.get_ticket(tid)
        if t and t["status"] == "in_work":
            hub.update_ticket(tid, status="done")
        hub.log_action(who, "stopped", tid)
        return True, "ok"

    def active(self):
        return [{"chat_id": DEMO_ACTOR["chat_id"], "ticket_id": tid, "actor": DEMO_ACTOR["name"],
                 "turns": sum(1 for m in hub.list_messages(tid) if m["role"] == "scammer"),
                 "typing": c["typing"], "started": c["started"]}
                for tid, c in self.cases.items() if c.get("active", True)]

    def budget(self):
        return {"used": 14, "limit": 300}


def demo_report(turns: int, started: str, finished: str) -> dict:
    """Маски — в том же формате, что rules.py: карта 6+4 цифры, телефон — последние 4."""
    return {
        "scheme": "dropper", "flags": ["dropper_signs", "too_good", "money_transfer_request"],
        "turns": turns, "actor": DEMO_ACTOR["name"],
        "started": started, "finished": finished,
        "cards": ["4111 11** **** 1111"], "card_hashes": ["demo-card-1"],
        "phones": ["+7 700 *** 00 00"], "phone_hashes": ["demo-phone-1"],
        "ibans": [], "iban_hashes": [], "domains": [],
        "usernames": ["@demo_curator"], "tme": ["t.me/demo_payjob"], "antifraud_sent": True,
    }


def seed_demo() -> None:
    """Вымышленные заявки за неделю: показывают очередь, отчёты и связь дел."""
    if hub.all_tickets(1):
        return
    hub.register_actor(DEMO_ACTOR["chat_id"], DEMO_ACTOR["username"], DEMO_ACTOR["name"])
    samples = [
        (6, "suspicious", "fine_gov", "Уведомление: штраф ПДД 15 000 ₸. Оплатите до завтра по ссылке egov-shtraf[.]demo, иначе дело в суд", []),
        (5, "scam", "bank_security", "Служба безопасности банка: на вас оформляется кредит. Чтобы отменить, назовите код из SMS", ["+7 700 *** 00 11"]),
        (4, "scam", "dropper", "Ищем студентов! 25 000 ₸ в день, нужна только карта. Писать @demo_boss", ["@demo_boss"]),
        (3, "scam", "sim_activator", "Оформи 5 SIM-карт на себя и получи 20 000 ₸. Подробности у @demo_simka", ["@demo_simka"]),
        (2, "suspicious", "prepayment", "Продаю iPhone 15 за 250 000 ₸, только предоплата 50% на Kaspi", []),
        (1, "scam", "fake_official", "Вас беспокоит следователь, на ваше имя открыто уголовное дело, никому не говорите", []),
        (0, "scam", "dropper", "Подработка для студентов 30 000 ₸ в день, нужна только карта Kaspi. Пиши @demo_recruiter", ["@demo_recruiter"]),
    ]
    for days_ago, verdict, scheme, text, contacts in samples:
        tid = hub.add_ticket("demo", verdict, scheme, text, contacts)
        created = (datetime.now() - timedelta(days=days_ago, hours=days_ago)).isoformat(timespec="seconds")
        hub.update_ticket(tid, created=created)
    # завершённые дела с отчётом: время переписки — через час после заявки, 20 минут
    def period(tid):
        t0 = datetime.fromisoformat(hub.get_ticket(tid)["created"]) + timedelta(hours=1)
        return t0.isoformat(timespec="seconds"), (t0 + timedelta(minutes=20)).isoformat(timespec="seconds")
    # №3 связан с будущим делом №7 общей картой и телефоном
    hub.update_ticket(3, status="done", report_data={**demo_report(9, *period(3)), "usernames": ["@demo_boss"], "tme": []})
    hub.update_ticket(2, status="done", report_data={
        **demo_report(6, *period(2)), "scheme": "bank_security", "flags": ["code_request", "authority_pressure"],
        "cards": [], "card_hashes": [], "usernames": [], "tme": [], "phones": ["+7 700 *** 00 11"],
        "phone_hashes": ["demo-phone-2"]})
    hub.update_ticket(5, status="rejected")
    # Журнал засеянных дел — по времени событий, а не по времени запуска сервера:
    # «гражданин передал заявку» = время заявки, отчёт = конец переписки, отклонение — через 30 минут.
    # list_audit сортирует по id, поэтому журнал переписываем целиком в хронологическом порядке.
    created = {t["id"]: t["created"] for t in hub.all_tickets(100)}
    plus = lambda ts, m: (datetime.fromisoformat(ts) + timedelta(minutes=m)).isoformat(timespec="seconds")  # noqa: E731
    events = [(created[tid], "citizen", "ticket_created", tid, hub.get_ticket(tid)["scheme"]) for tid in created]
    events += [(period(3)[1], "panel", "report", 3, "3"), (period(2)[1], "panel", "report", 2, "1"),
               (plus(created[5], 30), "panel", "rejected", 5, "")]
    with hub._conn() as c:
        c.execute("DELETE FROM audit")
        c.executemany("INSERT INTO audit (ts, who, action, ticket_id, detail) VALUES (?,?,?,?,?)", sorted(events))


# ---------- вход ----------

def client_ip(request) -> str:
    return (request.headers.get("X-Forwarded-For", "").split(",")[0].strip() or request.remote or "?")


def is_https(request) -> bool:
    return request.headers.get("X-Forwarded-Proto", request.scheme) == "https"


def _token(request) -> str:
    """Веб — cookie, мобильное приложение — заголовок Authorization: Bearer <token>."""
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:].strip()
    return request.cookies.get(COOKIE, "")


def session(request) -> dict | None:
    tok = _token(request)
    s = sessions.get(tok)
    if not s or s["exp"] < time.time():
        sessions.pop(tok, None)
        return None
    return s


def authed(request) -> bool:
    return session(request) is not None


def who(request) -> str:
    """Кто действует — пишется в журнал. Имя оператора из входа, для старой панели — panel."""
    s = session(request)
    return (s or {}).get("operator") or "panel"


def new_session(operator: str) -> str:
    tok = secrets.token_urlsafe(32)
    sessions[tok] = {"exp": time.time() + SESSION_HOURS * 3600, "operator": operator}
    return tok


def too_many_attempts(ip: str) -> bool:
    recent = [t for t in attempts.get(ip, []) if t > time.time() - 300]
    attempts[ip] = recent
    return len(recent) >= 5


def cors(request, resp):
    origin = request.headers.get("Origin", "")
    if DEV_CORS and LOCAL_ORIGIN.match(origin):
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Tuzaq, Authorization"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Vary"] = "Origin"
    return resp


@web.middleware
async def security(request, handler):
    path = request.path
    if request.method == "OPTIONS" and path.startswith("/api/"):
        return cors(request, web.Response(status=204))
    # Публичные: вход, проверка здоровья, статика старой панели и сам фронтенд (он проверяет вход через API)
    public = (path in ("/login", "/health", "/api/auth", "/api/me") or path.startswith("/static/")
              or not (path.startswith("/api/") or path in ("/classic", "/logout")))
    if not public and not authed(request):
        if path.startswith("/api/"):
            return cors(request, web.json_response({"error": "auth"}, status=401))
        raise web.HTTPFound("/login")
    if request.method == "POST" and path.startswith("/api/") and request.headers.get("X-Tuzaq") != "1":
        return cors(request, web.json_response({"error": "csrf"}, status=403))
    resp = await handler(request)
    cors(request, resp)
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Referrer-Policy"] = "no-referrer"
    # Новое приложение (React Native Web, Reanimated, expo-font) вставляет стили через <style> во время работы,
    # поэтому только для его страниц разрешены inline-СТИЛИ. Скрипты везде строго 'self' (без inline и eval).
    style_src = "'self' 'unsafe-inline'" if request.get("app_page") else "'self'"
    resp.headers["Content-Security-Policy"] = (
        f"default-src 'self'; img-src 'self' data: blob:; style-src {style_src}; script-src 'self'; "
        "font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    return resp


async def login_page(request):
    if request.method == "POST":
        ip = client_ip(request)
        if too_many_attempts(ip):
            raise web.HTTPFound("/login?e=wait")
        form = await request.post()
        if PASSWORD and hmac.compare_digest(str(form.get("password", "")), PASSWORD):
            tok = new_session("panel")
            hub.log_action("panel", "login")
            resp = web.HTTPFound("/classic")
            resp.set_cookie(COOKIE, tok, httponly=True, samesite="Strict", secure=is_https(request),
                            max_age=SESSION_HOURS * 3600)
            raise resp
        attempts[ip].append(time.time())
        raise web.HTTPFound("/login?e=bad")
    return web.FileResponse(os.path.join(STATIC, "login.html"))


async def logout(request):
    sessions.pop(request.cookies.get(COOKIE, ""), None)
    resp = web.HTTPFound("/login")
    resp.del_cookie(COOKIE)
    raise resp


async def api_auth(request):
    """Вход нового приложения: {password, operator} → cookie (веб) и token (мобильное приложение)."""
    ip = client_ip(request)
    if too_many_attempts(ip):
        return web.json_response({"ok": False, "code": "wait"}, status=429)
    try:
        body = await request.json()
    except (json.JSONDecodeError, ValueError):
        body = {}
    if not isinstance(body, dict):
        body = {}
    operator = " ".join(str(body.get("operator", "")).split())[:40]
    if not operator:
        return web.json_response({"ok": False, "code": "operator_required"}, status=400)
    if not (PASSWORD and hmac.compare_digest(str(body.get("password", "")), PASSWORD)):
        attempts[ip].append(time.time())
        return web.json_response({"ok": False, "code": "bad"}, status=401)
    tok = new_session(operator)
    hub.log_action(operator, "login")
    resp = web.json_response({"ok": True, "token": tok, "operator": operator, "demo": DEMO})
    resp.set_cookie(COOKIE, tok, httponly=True, samesite="Strict", secure=is_https(request),
                    max_age=SESSION_HOURS * 3600)
    return resp


async def api_me(request):
    """Кто вошёл. Без входа — operator: null (без 401, чтобы страница входа не сыпала ошибками в консоль)."""
    s = session(request)
    return web.json_response({"operator": s["operator"] if s else None, "demo": DEMO})


async def api_logout(request):
    sessions.pop(_token(request), None)
    resp = web.json_response({"ok": True})
    resp.del_cookie(COOKIE)
    return resp


# ---------- API ----------

def ops(request):
    return request.app["ops"]


async def api_labels(request):
    return web.json_response({
        "schemes": {"ru": SCHEME_LABELS, "kz": SCHEME_LABELS_KZ},
        "flags": {"ru": FLAGS, "kz": FLAGS_KZ},
        "demo": DEMO,
    })


async def api_schemes(request):
    """Справочник схем для оператора: тексты бота из schemes.py как есть (на русском).
    Казахский перевод текстов — во фронтенде (app/src/lib/schemeTextsKz.ts), пока его не вычитают."""
    out = []
    for sid, label in SCHEME_LABELS.items():
        if sid == "none":
            continue
        txt = SCHEME_TEXTS.get(sid, {})
        out.append({
            "id": sid,
            "label": {"ru": label, "kz": SCHEME_LABELS_KZ.get(sid, label)},
            "hint": SCHEME_HINTS.get(sid, ""),
            "what": txt.get("what", ""),
            "do": list(txt.get("do", [])),
            "law": txt.get("law"),
            "law_kz": txt.get("law_kz"),   # казахский вариант статьи (есть не у всех схем)
        })
    return web.json_response({"schemes": out})


def short(t: dict) -> dict:
    r = t["report_data"] or {}
    return {"id": t["id"], "created": t["created"], "verdict": t["verdict"], "scheme": t["scheme"],
            "status": t["status"], "contacts": t["contacts"], "preview": t["text"][:160],
            "requisites": sum(len(r.get(k, [])) for k in hub.REQ_KEYS)}


async def api_state(request):
    o = ops(request)
    return web.json_response({
        "stats": hub.stats(),
        "tickets": [short(t) for t in hub.all_tickets(300)],
        "actors": [{"chat_id": a["chat_id"], "name": a["name"], "username": a["username"]}
                   for a in hub.list_actors()],
        "active": o.active(),
        "budget": o.budget(),
        "audit": hub.list_audit(60),
        "now": datetime.now().isoformat(timespec="seconds"),
    })


async def api_ticket(request):
    tid = int(request.match_info["tid"])
    t = hub.get_ticket(tid)
    if not t:
        return web.json_response({"error": "not_found"}, status=404)
    t.pop("report", None)       # HTML-версия для Telegram, панели не нужна
    t.pop("citizen_hash", None)  # гражданин анонимен и для оператора
    case = next((c for c in ops(request).active() if c["ticket_id"] == tid), None)
    return web.json_response({
        "ticket": t,
        "messages": hub.list_messages(tid, int(request.query.get("after", 0))),
        "case": case,
        "related": hub.related(tid),
        "audit": hub.list_audit(30, tid),
    })


async def api_action(request):
    tid = int(request.match_info["tid"])
    action = request.match_info["action"]
    try:
        body = await request.json() if request.can_read_body else {}
    except (json.JSONDecodeError, ValueError):
        body = {}
    if not isinstance(body, dict):
        body = {}
    o = ops(request)
    name = who(request)
    if action == "launch":
        # Правовая модель: агент — только по заявке гражданина и с согласия прокурора (в прототипе — симуляция)
        if body.get("prosecutor_consent") is not True:
            return web.json_response({"ok": False, "code": "consent_required"})
        try:
            term = max(1, min(30, int(body.get("term_days", 30))))
        except (TypeError, ValueError):
            term = 30
        # режим (раздел 12): reply — Айгерим первой пишет нейтральный отклик; wait — ждёт вербовщика. Без mode — reply.
        mode = body.get("mode") or "reply"
        if mode not in MODES:
            return web.json_response({"ok": False, "code": "bad_mode", "error": "bad_mode"}, status=400)
        actor = body.get("actor_chat_id")
        ok, code = await o.launch(tid, name, int(actor) if actor not in (None, "") else None, mode)
        if ok:
            hub.log_action(name, "consent", tid, str(term))
    elif action == "reject":
        ok, code = await o.reject(tid, name)
    elif action == "report":
        ok, code = await o.report(tid, name)
    elif action == "stop":
        ok, code = await o.stop(tid, name)
    else:
        return web.json_response({"error": "bad_action"}, status=400)
    return web.json_response({"ok": ok, "code": code})


def export_rows() -> list[dict]:
    """Строки выгрузки: только маски реквизитов, без текстов граждан."""
    out = []
    for t in reversed(hub.all_tickets(5000)):
        r = t["report_data"] or {}
        out.append({"id": t["id"], "created": t["created"], "status": t["status"], "verdict": t["verdict"],
                    "scheme": t["scheme"], "turns": r.get("turns"), "flags": r.get("flags", []),
                    **{k: r.get(k, []) for k in hub.REQ_KEYS}, "antifraud_sent": bool(r.get("antifraud_sent"))})
    return out


async def api_export_json(request):
    """Для выгрузки CSV/Excel в приложении с учётом фильтров (фильтрует фронтенд)."""
    fmt = request.query.get("format", "")
    if fmt in ("csv", "xlsx"):
        hub.log_action(who(request), "export", None, fmt)
    return web.json_response({"rows": export_rows()})


async def api_audit(request):
    try:
        limit = max(1, min(2000, int(request.query.get("limit", 500))))
    except ValueError:
        limit = 500
    return web.json_response({"audit": hub.list_audit(limit)})


async def api_graph(request):
    """Граф связей: узлы — дела с отчётом и их реквизиты (маски), рёбра — дело ↔ реквизит."""
    nodes, edges, seen = [], [], set()
    pairs = (("cards", "card_hashes"), ("phones", "phone_hashes"), ("ibans", "iban_hashes"))
    for t in hub.all_tickets(1000):
        r = t["report_data"]
        if not r:
            continue
        nodes.append({"id": f"t{t['id']}", "kind": "case", "ticket_id": t["id"], "scheme": t["scheme"],
                      "status": t["status"]})
        items = []
        for shown, hashes in pairs:
            vals, hs = r.get(shown, []), r.get(hashes, [])
            items += [(shown, f"{hashes}:{h}", vals[i] if i < len(vals) else "•••") for i, h in enumerate(hs)]
        for k in ("domains", "usernames", "tme"):
            items += [(k, f"{k}:{v.lower()}", v) for v in r.get(k, [])]
        for kind, key, label in items:
            nid = "r" + hashlib.sha1(key.encode()).hexdigest()[:12]
            if nid not in seen:
                seen.add(nid)
                nodes.append({"id": nid, "kind": kind, "label": label})
            edges.append({"source": f"t{t['id']}", "target": nid})
    return web.json_response({"nodes": nodes, "edges": edges})


async def api_export(request):
    """CSV по делам: только маски реквизитов, без текстов граждан."""
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["заявка", "создана", "статус", "вердикт", "схема", "реплик", "карты (маска)",
                "телефоны (маска)", "IBAN (маска)", "домены", "аккаунты", "ссылки t.me"])
    for r in export_rows():
        w.writerow([r["id"], r["created"], r["status"], r["verdict"], SCHEME_LABELS.get(r["scheme"], r["scheme"]),
                    r["turns"] or "", *(";".join(r[k]) for k in hub.REQ_KEYS)])
    hub.log_action(who(request), "export", None, "csv")
    return web.Response(body=("﻿" + buf.getvalue()).encode("utf-8"), content_type="text/csv",
                        headers={"Content-Disposition": "attachment; filename=tuzaq_cases.csv"})


async def classic(request):
    return web.FileResponse(os.path.join(STATIC, "panel.html"))


async def spa(request):
    """Новый фронтенд: файл из web/app, иначе index.html (маршруты Expo Router)."""
    index_file = os.path.join(APP_DIR, "index.html")
    if not os.path.isfile(index_file):
        raise web.HTTPFound("/classic")
    rel = request.match_info.get("tail", "")
    root = os.path.realpath(APP_DIR)
    target = os.path.realpath(os.path.join(root, rel))
    if rel and target.startswith(root + os.sep) and os.path.isfile(target):
        resp = web.FileResponse(target)
        if rel.startswith("_expo/"):
            resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"  # у бандлов хеш в имени
        return resp
    request["app_page"] = True
    resp = web.FileResponse(index_file)
    resp.headers["Cache-Control"] = "no-cache"
    return resp


async def health(request):
    return web.Response(text="ok")


def build_app(demo: bool = DEMO) -> web.Application:
    app = web.Application(middlewares=[security], client_max_size=64 * 1024)
    app["ops"] = DemoOps() if demo else RealOps()
    app.router.add_get("/classic", classic)
    app.router.add_route("*", "/login", login_page)
    app.router.add_get("/logout", logout)
    app.router.add_get("/health", health)
    app.router.add_get("/api/labels", api_labels)
    app.router.add_get("/api/schemes", api_schemes)
    app.router.add_get("/api/state", api_state)
    app.router.add_get("/api/ticket/{tid:\\d+}", api_ticket)
    app.router.add_post("/api/ticket/{tid:\\d+}/{action}", api_action)
    app.router.add_get("/api/export.csv", api_export)
    app.router.add_get("/api/export.json", api_export_json)
    app.router.add_get("/api/audit", api_audit)
    app.router.add_get("/api/graph", api_graph)
    app.router.add_post("/api/auth", api_auth)
    app.router.add_get("/api/me", api_me)
    app.router.add_post("/api/logout", api_logout)
    app.router.add_static("/static/", os.path.join(STATIC, "static"))
    app.router.add_get("/{tail:.*}", spa)    # последним: всё остальное — новое приложение
    return app


async def start(port: int | None = None) -> web.AppRunner | None:
    """Запуск панели внутри run.py. Без PANEL_PASSWORD панель не поднимается."""
    if not PASSWORD:
        log.warning("PANEL_PASSWORD не задан — веб-панель выключена")
        return None
    runner = web.AppRunner(build_app())
    await runner.setup()
    port = port or int(os.getenv("PORT", "8080"))
    await web.TCPSite(runner, "0.0.0.0", port).start()
    log.info("Веб-панель МВД: порт %s", port)
    return runner


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    if not DEMO:
        raise SystemExit("Отдельно панель запускается только в демо-режиме: python web.py --demo\n"
                         "Настоящая панель стартует вместе с ботами: python run.py")
    seed_demo()
    port = int(os.getenv("PORT", "8080"))
    print(f"Демо-панель: http://localhost:{port}  (пароль: {'из PANEL_PASSWORD' if os.getenv('PANEL_PASSWORD') else 'demo'})")
    web.run_app(build_app(True), port=port, print=None)
