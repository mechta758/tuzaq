"""Тұзақ: общая база заявок и связь двух ботов и веб-панели.

Гражданин (bot.py) передаёт подозрительное сообщение → заявка в базе →
оператор МВД (agent.py в Telegram или web.py в браузере) запускает агента «Айгерим».
База — SQLite-файл data/tuzaq.db (путь можно сменить переменной TUZAQ_DB).
На Railway файл живёт до перезапуска сервиса.
"""
import json
import os
import sqlite3
import time
from collections import Counter
from datetime import datetime, timedelta

# Время Казахстана (UTC+5) для всего процесса: сервер Railway работает в UTC.
# POSIX-формат не требует базы часовых поясов в контейнере.
# На Windows нет time.tzset, а сама переменная TZ в этом формате сдвигает часы (CRT читает её по-своему) —
# там время ноутбука и так местное, поэтому TZ задаём только на Linux/macOS (Railway).
if hasattr(time, "tzset"):
    os.environ.setdefault("TZ", "<+05>-5")
    time.tzset()

DB = os.getenv("TUZAQ_DB") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "tuzaq.db")

# Агент подставляет сюда функцию, которая шлёт оператору уведомление о новой заявке.
notify_new_ticket = None


def _conn() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(DB), exist_ok=True)
    c = sqlite3.connect(DB)
    c.row_factory = sqlite3.Row
    return c


def _now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def init() -> None:
    with _conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created TEXT, citizen_hash TEXT, verdict TEXT, scheme TEXT,
            text TEXT, contacts TEXT, status TEXT DEFAULT 'new',
            target_chat INTEGER, report TEXT)""")
        cols = {r[1] for r in c.execute("PRAGMA table_info(tickets)")}
        if "report_json" not in cols:
            c.execute("ALTER TABLE tickets ADD COLUMN report_json TEXT")
        c.execute("""CREATE TABLE IF NOT EXISTS actors (
            chat_id INTEGER PRIMARY KEY, username TEXT, name TEXT, registered TEXT)""")
        # Переписка агента: role = scammer | agent
        c.execute("""CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, chat_id INTEGER,
            ticket_id INTEGER, role TEXT, text TEXT)""")
        # Журнал действий операторов — кто, когда и что сделал (требование к контролю за агентом)
        c.execute("""CREATE TABLE IF NOT EXISTS audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, who TEXT,
            action TEXT, ticket_id INTEGER, detail TEXT)""")


# ---------- заявки ----------

def add_ticket(citizen_hash: str, verdict: str, scheme: str, text: str, contacts: list) -> int:
    with _conn() as c:
        cur = c.execute(
            "INSERT INTO tickets (created, citizen_hash, verdict, scheme, text, contacts) VALUES (?,?,?,?,?,?)",
            (_now(), citizen_hash, verdict, scheme, text[:3000], json.dumps(contacts, ensure_ascii=False)))
        tid = cur.lastrowid
    log_action("citizen", "ticket_created", tid, scheme)
    return tid


def _ticket(row) -> dict | None:
    if not row:
        return None
    t = dict(row)
    t["contacts"] = json.loads(t["contacts"] or "[]")
    t["report_data"] = json.loads(t.get("report_json") or "null")
    t.pop("report_json", None)
    return t


def get_ticket(ticket_id: int) -> dict | None:
    with _conn() as c:
        return _ticket(c.execute("SELECT * FROM tickets WHERE id=?", (ticket_id,)).fetchone())


def list_tickets(statuses=("new",), limit: int = 10) -> list:
    marks = ",".join("?" * len(statuses))
    with _conn() as c:
        rows = c.execute(f"SELECT * FROM tickets WHERE status IN ({marks}) ORDER BY id DESC LIMIT ?",
                         (*statuses, limit)).fetchall()
    return [_ticket(r) for r in rows]


def all_tickets(limit: int = 300) -> list:
    with _conn() as c:
        rows = c.execute("SELECT * FROM tickets ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [_ticket(r) for r in rows]


def update_ticket(ticket_id: int, **fields) -> None:
    if not fields:
        return
    if "report_data" in fields:
        fields["report_json"] = json.dumps(fields.pop("report_data"), ensure_ascii=False)
    sets = ", ".join(f"{k}=?" for k in fields)
    with _conn() as c:
        c.execute(f"UPDATE tickets SET {sets} WHERE id=?", (*fields.values(), ticket_id))


# ---------- «мошенники» стенда ----------

def register_actor(chat_id: int, username: str | None, name: str) -> None:
    with _conn() as c:
        c.execute("INSERT OR REPLACE INTO actors VALUES (?,?,?,?)",
                  (chat_id, (username or "").lower(), name, _now()))


def list_actors() -> list:
    with _conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM actors ORDER BY registered DESC").fetchall()]


def find_actor(contacts: list) -> dict | None:
    """Ищет зарегистрированного «мошенника» по @username из заявки."""
    names = {x.lstrip("@").lower() for x in contacts if x.startswith("@")}
    for a in list_actors():
        if a["username"] and a["username"] in names:
            return a
    return None


# ---------- переписка и журнал ----------

def add_message(chat_id: int, ticket_id: int | None, role: str, text: str) -> None:
    with _conn() as c:
        c.execute("INSERT INTO messages (ts, chat_id, ticket_id, role, text) VALUES (?,?,?,?,?)",
                  (_now(), chat_id, ticket_id, role, text[:4000]))


def attach_messages(chat_id: int, ticket_id: int) -> None:
    """Переписка, начатая до запуска агента (без заявки), привязывается к заявке."""
    with _conn() as c:
        c.execute("UPDATE messages SET ticket_id=? WHERE chat_id=? AND ticket_id IS NULL", (ticket_id, chat_id))


def list_messages(ticket_id: int, after_id: int = 0) -> list:
    with _conn() as c:
        rows = c.execute("SELECT * FROM messages WHERE ticket_id=? AND id>? ORDER BY id",
                         (ticket_id, after_id)).fetchall()
    return [dict(r) for r in rows]


def log_action(who: str, action: str, ticket_id: int | None = None, detail: str = "") -> None:
    with _conn() as c:
        c.execute("INSERT INTO audit (ts, who, action, ticket_id, detail) VALUES (?,?,?,?,?)",
                  (_now(), who, action, ticket_id, detail[:300]))


def list_audit(limit: int = 40, ticket_id: int | None = None) -> list:
    with _conn() as c:
        if ticket_id is None:
            rows = c.execute("SELECT * FROM audit ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
        else:
            rows = c.execute("SELECT * FROM audit WHERE ticket_id=? ORDER BY id DESC LIMIT ?",
                             (ticket_id, limit)).fetchall()
    return [dict(r) for r in rows]


# ---------- аналитика ----------

REQ_KEYS = ("cards", "phones", "ibans", "domains", "usernames", "tme")


def _ids(report: dict) -> set:
    """Идентификаторы реквизитов для сопоставления дел: хеши карт/телефонов/IBAN, домены, аккаунты."""
    out = set()
    for k in ("card_hashes", "phone_hashes", "iban_hashes"):
        out |= {f"{k}:{h}" for h in report.get(k, [])}
    for k in ("domains", "usernames", "tme"):
        out |= {f"{k}:{v.lower()}" for v in report.get(k, [])}
    return out


def related(ticket_id: int) -> list:
    """Другие дела, где встретились те же реквизиты — признак одной группы."""
    me = get_ticket(ticket_id)
    if not me or not me["report_data"]:
        return []
    mine = _ids(me["report_data"])
    out = []
    for t in all_tickets(1000):
        if t["id"] == ticket_id or not t["report_data"]:
            continue
        common = mine & _ids(t["report_data"])
        if common:
            out.append({"id": t["id"], "common": len(common)})
    return out


def stats() -> dict:
    tickets = all_tickets(5000)
    by_status = Counter(t["status"] for t in tickets)
    by_scheme = Counter(t["scheme"] for t in tickets)
    req = Counter()
    for t in tickets:
        r = t["report_data"] or {}
        for k in REQ_KEYS:
            req[k] += len(r.get(k, []))
    today = datetime.now().date()
    days = [(today - timedelta(days=i)).isoformat() for i in range(6, -1, -1)]
    per_day = Counter(t["created"][:10] for t in tickets)
    return {
        "total": len(tickets),
        "by_status": {s: by_status.get(s, 0) for s in ("new", "in_work", "done", "rejected")},
        "by_scheme": by_scheme.most_common(),
        "requisites": dict(req),
        "requisites_total": sum(req.values()),
        "per_day": [[d, per_day.get(d, 0)] for d in days],
    }


init()
