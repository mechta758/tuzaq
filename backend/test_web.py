"""Тест API веб-панели в демо-режиме (без Telegram и без ключей).

Запуск:  python test_web.py
Проверяет вход с именем оператора, токен для мобильного, CSRF, согласие прокурора,
журнал с именем оператора, выгрузку, граф и раздачу нового фронтенда.
"""
import asyncio
import os
import tempfile

os.environ["TUZAQ_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")  # не трогаем data/demo.db
os.environ["PANEL_PASSWORD"] = "test-pass"

from aiohttp.test_utils import TestClient, TestServer  # noqa: E402

import web  # noqa: E402

assert web.hub.DB == os.environ["TUZAQ_DB"], "тест не должен трогать data/demo.db"

H = {"X-Tuzaq": "1"}


async def main():
    web.PASSWORD = "test-pass"
    web.seed_demo()
    client = TestClient(TestServer(web.build_app(True)))
    await client.start_server()
    try:
        r = await client.get("/api/state")
        assert r.status == 401, r.status

        # seed_demo: журнал засеянных дел — по времени событий и в хронологическом порядке
        from datetime import datetime as _dt
        seeded = web.hub.list_audit(50)
        created = {t["id"]: t["created"] for t in web.hub.all_tickets(100)}
        for a in seeded:
            if a["action"] == "ticket_created":
                assert a["ts"] == created[a["ticket_id"]], (a, created[a["ticket_id"]])
        rep3 = web.hub.get_ticket(3)["report_data"]
        assert any(a["action"] == "report" and a["ticket_id"] == 3 and a["ts"] == rep3["finished"] for a in seeded)
        ts_by_id = [a["ts"] for a in sorted(seeded, key=lambda a: a["id"])]
        assert ts_by_id == sorted(ts_by_id), "журнал засеянных дел не по порядку"
        assert all(_dt.fromisoformat(a["ts"]) <= _dt.now() for a in seeded)
        r = await client.get("/api/me")
        assert r.status == 200 and (await r.json())["operator"] is None

        r = await client.post("/api/auth", json={"password": "x", "operator": "Мадина"}, headers=H)
        assert r.status == 401
        r = await client.post("/api/auth", json={"password": "test-pass", "operator": "  "}, headers=H)
        assert (await r.json())["code"] == "operator_required"
        r = await client.post("/api/auth", json={"password": "test-pass", "operator": "Мадина"})
        assert r.status == 403, "POST без X-Tuzaq должен блокироваться (CSRF)"

        r = await client.post("/api/auth", json={"password": "test-pass", "operator": "Мадина"}, headers=H)
        body = await r.json()
        assert body["ok"] and body["token"] and body["operator"] == "Мадина"
        token = body["token"]

        r = await client.get("/api/me")          # cookie
        assert (await r.json())["operator"] == "Мадина"

        # мобильное приложение: Bearer-токен без cookie
        client.session.cookie_jar.clear()
        r = await client.get("/api/state", headers={"Authorization": f"Bearer {token}"})
        assert r.status == 200
        auth = {"Authorization": f"Bearer {token}", **H}

        r = await client.post("/api/ticket/6/launch", json={}, headers=auth)
        assert (await r.json())["code"] == "consent_required"
        r = await client.post("/api/ticket/7/launch", json={"prosecutor_consent": True, "term_days": 30},
                              headers=auth)
        assert (await r.json())["ok"], "запуск по заявке №7"

        r = await client.get("/api/audit?limit=50", headers=auth)
        audit = (await r.json())["audit"]
        acts = {(a["who"], a["action"]) for a in audit if a["ticket_id"] == 7}
        assert ("Мадина", "launched") in acts and ("Мадина", "consent") in acts, acts

        # раздел 12: режимы запуска. Без mode — reply (отклик), detail = «имя · режим»
        det = {a["ticket_id"]: a["detail"] for a in audit if a["action"] == "launched"}
        assert det[7].endswith("· отклик на объявление"), det
        r = await client.post("/api/ticket/4/launch", json={"prosecutor_consent": True, "mode": "spam"}, headers=auth)
        assert r.status == 400 and (await r.json())["code"] == "bad_mode"
        r = await client.post("/api/ticket/6/launch", json={"prosecutor_consent": True, "mode": "wait"}, headers=auth)
        assert (await r.json())["ok"], "запуск №6 в режиме ожидания"
        r = await client.get("/api/audit?limit=50", headers=auth)
        det = {a["ticket_id"]: a["detail"] for a in (await r.json())["audit"] if a["action"] == "launched"}
        assert det[6].endswith("· ожидание сообщения"), det
        # демо: в режиме reply первой пишет Айгерим, в режиме wait — первым пишет «вербовщик»
        await asyncio.sleep(3.2)
        m7 = (await (await client.get("/api/ticket/7", headers=auth)).json())["messages"]
        m6 = (await (await client.get("/api/ticket/6", headers=auth)).json())["messages"]
        assert m7 and m7[0]["role"] == "agent", m7
        assert m6 == [], "в режиме ожидания агент молчит"
        await asyncio.sleep(3.5)
        m6 = (await (await client.get("/api/ticket/6", headers=auth)).json())["messages"]
        assert m6 and m6[0]["role"] == "scammer", m6

        r = await client.post("/api/ticket/7/stop", json={}, headers=auth)
        assert (await r.json())["ok"]
        r = await client.post("/api/ticket/6/stop", json={}, headers=auth)
        assert (await r.json())["ok"]

        r = await client.get("/api/export.json?format=xlsx", headers=auth)
        rows = (await r.json())["rows"]
        assert len(rows) == 7 and "text" not in rows[0]

        r = await client.get("/api/graph", headers=auth)
        g = await r.json()
        assert any(n["kind"] == "case" for n in g["nodes"]) and g["edges"]

        r = await client.get("/api/export.csv", headers=auth)
        assert r.status == 200

        # справочник схем (раздел 11 п. 13)
        r = await client.get("/api/schemes", headers=auth)
        sch = {x["id"]: x for x in (await r.json())["schemes"]}
        assert "none" not in sch and sch["dropper"]["law"] and sch["dropper"]["do"], "справочник схем"
        assert sch["dropper"]["label"]["kz"] and sch["bank_security"]["what"]
        # ст. 232-1 по частям: отдавшему карту — до 3 лет, переводы — до 5, скупщикам — до 7; примечание об освобождении
        law = sch["dropper"]["law"]
        assert all(x in law for x in ("до 3 лет (ч. 1–3)", "до 5 лет (ч. 4–6)", "до 7 лет (ч. 7)", "примечание к ст. 232-1")), law
        assert "232-1" in (sch["dropper"]["law_kz"] or "") and "7-бөлік" in sch["dropper"]["law_kz"]

        # демо-отчёт: маски как в rules.py, время переписки — через час после заявки (раздел 11 п. 2–3)
        r = await client.get("/api/ticket/3", headers=auth)
        t3 = (await r.json())["ticket"]
        rep = t3["report_data"]
        assert rep["cards"] == ["4111 11** **** 1111"] and rep["phones"] == ["+7 700 *** 00 00"], rep
        from datetime import datetime, timedelta
        assert datetime.fromisoformat(rep["started"]) == datetime.fromisoformat(t3["created"]) + timedelta(hours=1)
        assert datetime.fromisoformat(rep["finished"]) - datetime.fromisoformat(rep["started"]) == timedelta(minutes=20)

        # фронтенд и старая панель
        r = await client.get("/signin", allow_redirects=False)
        assert r.status in (200, 302)
        r = await client.get("/cases/7", allow_redirects=False)
        assert r.status in (200, 302)
        if r.status == 200:  # фронтенд собран: inline разрешены только стили, скрипты — строго 'self'
            csp = r.headers["Content-Security-Policy"]
            assert "style-src 'self' 'unsafe-inline'" in csp and "script-src 'self';" in csp, csp
        r = await client.get("/api/me")
        assert "style-src 'self';" in r.headers["Content-Security-Policy"], "API — строгая CSP"
        r = await client.get("/classic", allow_redirects=False)
        assert r.status == 302  # без cookie — на /login
        r = await client.get("/../web.py", allow_redirects=False)
        assert b"PANEL_PASSWORD" not in await r.read(), "выход за пределы web/app"
        print("OK: все проверки API прошли")
    finally:
        await client.close()
        for task in asyncio.all_tasks():
            if task is not asyncio.current_task():
                task.cancel()


asyncio.run(main())
