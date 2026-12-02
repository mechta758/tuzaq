"""Проверка точности бота на тестовых строках датасета.

Берёт строки «тест» и «тест (пересказ)», прогоняет через бота (правила + Claude)
и считает метрики. Результат по каждой строке — в data/eval_results.csv.

Запуск: python evaluate.py dataset.xlsx
Стоимость прогона ~40 строк на Claude Haiku 5.5 — доли цента.
"""
import asyncio
import csv
import json
import os
import sys

import pandas as pd
from dotenv import load_dotenv

from analyze import analyze
from classifier import Classifier
from schemes import LABEL_TO_ID

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
SCAM_VERDICTS = {"scam", "suspicious"}
HERE = os.path.dirname(os.path.abspath(__file__))
PHRASES = os.path.join(HERE, "phrases.json")
RESULTS = os.path.join(HERE, "data", "eval_results.csv")


def leakage_check(texts: list[str]) -> int:
    """Сколько тестовых текстов случайно попали в phrases.json."""
    if not os.path.exists(PHRASES):
        return 0
    with open(PHRASES, encoding="utf-8") as f:
        phrases = {p for v in json.load(f).values() for p in v}
    return sum(1 for t in texts if t[:400] in phrases)


async def main(path: str):
    df = pd.read_excel(path, sheet_name="Датасет")
    test = df[df["Использование"].isin(["тест", "тест (пересказ)"])].copy()
    clf = Classifier(os.getenv("ANTHROPIC_API_KEY", ""), os.getenv("CLAUDE_MODEL", "claude-haiku-5-5"))

    texts = [str(t) for t in test["Текст сообщения (дословно)"]]
    leaks = leakage_check(texts)
    if leaks:
        print(f"⚠️ {leaks} тестовых строк есть в phrases.json — уберите их из промпта!")

    rows, tokens_in, tokens_out = [], 0, 0
    for _, r in test.iterrows():
        mode = "call" if r["Использование"] == "тест (пересказ)" else "check"
        try:
            a = await analyze(clf, mode, str(r["Текст сообщения (дословно)"]), "eval")
        except Exception as e:  # одна кривая строка не должна останавливать весь прогон
            print(f"№{r['№']}: ⚠️ ошибка обработки: {e}")
            continue
        tokens_in += a.model.input_tokens
        tokens_out += a.model.output_tokens
        truth_scam = str(r["Мошенничество?"]).strip() == "да"
        pred_scam = a.verdict in SCAM_VERDICTS
        truth_scheme = LABEL_TO_ID.get(str(r["Схема"]).strip(), "?")
        rows.append({
            "№": r["№"], "использование": r["Использование"], "правда_мошенничество": truth_scam,
            "бот_вердикт": a.verdict, "верно_да_нет": truth_scam == pred_scam,
            "правда_схема": truth_scheme, "бот_схема": a.scheme, "верно_схема": truth_scheme == a.scheme,
            "сработали_правила": ";".join(a.rule_strong), "модель_ответила": a.model.ok,
        })
        print(f"№{r['№']}: {'✅' if truth_scam == pred_scam else '❌'} {a.verdict:10} {a.scheme}")

    scams = [x for x in rows if x["правда_мошенничество"]]
    legit = [x for x in rows if not x["правда_мошенничество"]]
    recall = sum(x["бот_вердикт"] in SCAM_VERDICTS for x in scams) / max(len(scams), 1)
    fpr = sum(x["бот_вердикт"] in SCAM_VERDICTS for x in legit) / max(len(legit), 1)
    scheme_acc = sum(x["верно_схема"] for x in scams) / max(len(scams), 1)

    os.makedirs(os.path.dirname(RESULTS), exist_ok=True)
    with open(RESULTS, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    print("\n===== Итог =====")
    print(f"Строк в тесте: {len(rows)} (мошеннических {len(scams)}, настоящих {len(legit)})")
    print(f"Нашёл мошенничество (recall): {recall:.0%}")
    print(f"Ложные тревоги на настоящих SMS: {fpr:.0%}")
    print(f"Схема определена верно: {scheme_acc:.0%}")
    no_model = sum(not x["модель_ответила"] for x in rows)
    if no_model:
        print(f"⚠️ Модель не ответила в {no_model} строках из {len(rows)} — там сработали только правила")
    print(f"Токены: вход {tokens_in}, выход {tokens_out}")
    print("Подробно по строкам: data/eval_results.csv")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "dataset.xlsx"))
