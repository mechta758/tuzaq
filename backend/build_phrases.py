"""Собирает phrases.json для промпта из выгрузки датасета.

Берёт ТОЛЬКО строки с «Использование = промпт (фразы)».
Тестовые строки в промпт не попадают — иначе точность будет завышена.

Запуск: python build_phrases.py dataset.xlsx
"""
import json
import os
import sys

import pandas as pd

from schemes import LABEL_TO_ID

MAX_LEN = 400  # длинные фразы обрезаем, чтобы промпт оставался коротким и дешёвым


def main(path: str):
    df = pd.read_excel(path, sheet_name="Датасет")
    rows = df[df["Использование"] == "промпт (фразы)"]
    out: dict[str, list[str]] = {}
    skipped = 0
    for _, r in rows.iterrows():
        scheme = LABEL_TO_ID.get(str(r["Схема"]).strip())
        text = str(r["Текст сообщения (дословно)"]).strip()
        if not scheme or not text or text == "nan":
            skipped += 1
            continue
        out.setdefault(scheme, []).append(text[:MAX_LEN])
    out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "phrases.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    total = sum(len(v) for v in out.values())
    print(f"Готово: {total} фраз по {len(out)} схемам записано в phrases.json (пропущено: {skipped})")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "dataset.xlsx")
