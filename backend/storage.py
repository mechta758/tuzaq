"""Журнал проверок для панели аналитика. Текст сообщений НЕ сохраняется."""
import csv
import hashlib
import os
from datetime import datetime, timezone

LOG_PATH = os.path.join(os.path.dirname(__file__), "data", "checks.csv")
COLUMNS = [
    "time_utc", "user_hash", "mode", "input", "verdict", "scheme", "flags",
    "cards_masked", "cards_hash", "phones_masked", "phones_hash", "ibans_masked", "ibans_hash",
    "domains", "model_ok", "input_tokens", "output_tokens",
]


def user_hash(user_id: int, salt: str) -> str:
    return hashlib.sha256(f"{salt}user{user_id}".encode()).hexdigest()[:12]


def log_check(user_id: int, salt: str, mode: str, input_type: str, analysis) -> None:
    os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
    new_file = not os.path.exists(LOG_PATH)
    e = analysis.extracted
    row = {
        "time_utc": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
        "user_hash": user_hash(user_id, salt),
        "mode": mode,
        "input": input_type,
        "verdict": analysis.verdict,
        "scheme": analysis.scheme,
        "flags": ";".join(analysis.flags),
        "cards_masked": ";".join(m for m, _ in e.cards),
        "cards_hash": ";".join(h for _, h in e.cards),
        "phones_masked": ";".join(m for m, _ in e.phones),
        "phones_hash": ";".join(h for _, h in e.phones),
        "ibans_masked": ";".join(m for m, _ in e.ibans),
        "ibans_hash": ";".join(h for _, h in e.ibans),
        "domains": ";".join(e.domains),
        "model_ok": analysis.model.ok,
        "input_tokens": analysis.model.input_tokens,
        "output_tokens": analysis.model.output_tokens,
    }
    # utf-8-sig — чтобы Excel на Windows правильно показал кириллицу
    with open(LOG_PATH, "a", newline="", encoding="utf-8-sig" if new_file else "utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        if new_file:
            w.writeheader()
        w.writerow(row)
