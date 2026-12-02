"""Сведение правил и модели в итоговый вердикт и текст ответа."""
import html
from dataclasses import dataclass, field

from classifier import Classifier, ModelResult
from rules import Extracted, apply_rules, extract
from schemes import (FLAGS, FOOTER, NO_SIGNS_NOTE, SCHEME_LABELS, SCHEME_TEXTS,
                     VERDICT_HEADERS)

RANK = {"no_signs": 0, "legit": 0, "unknown": 0, "suspicious": 1, "scam": 2}

# если сработало сильное правило, а модель схему не определила
FLAG_TO_SCHEME = {
    "apk_file": "malware_apk",
    "dropper_signs": "dropper",
    "safe_account": "invest_safe_account",
    "code_request": "sms_code",
    "remote_access": "phishing",
    "suspicious_link": "phishing",
}
NOT_SCAM_SCHEMES = {"none", "legit_sms", "hoax_warning"}


@dataclass
class Analysis:
    verdict: str
    scheme: str
    flags: list
    extracted: Extracted
    model: ModelResult
    rule_strong: list = field(default_factory=list)


async def analyze(classifier: Classifier | None, mode: str, text: str, salt: str,
                  image_bytes: bytes | None = None, pdf_bytes: bytes | None = None) -> Analysis:
    model = (await classifier.classify(mode, text, image_bytes, pdf_bytes)
             if classifier else ModelResult(ok=False))

    # для скриншота правила работают по тексту, который прочитала модель
    full_text = text
    if (image_bytes or pdf_bytes) and model.transcript:
        full_text = (text + "\n" + model.transcript).strip()

    extracted = extract(full_text, salt)
    rules = apply_rules(full_text, extracted)

    if model.ok:
        verdict, scheme = model.verdict, model.scheme
        if rules.strong:
            verdict = "scam"
        elif rules.verdict == "suspicious" and verdict == "no_signs":
            verdict = "suspicious"
    else:
        verdict = rules.verdict if rules.verdict != "no_signs" else "unknown"
        scheme = "none"

    if verdict in ("scam", "suspicious") and scheme in NOT_SCAM_SCHEMES:
        scheme = next((FLAG_TO_SCHEME[f] for f in FLAG_TO_SCHEME if f in rules.strong), "phishing")
    if mode == "job" and "dropper_signs" in rules.strong:
        scheme = "dropper"

    flags = []
    for f in rules.strong + model.flags + rules.soft:
        if f in FLAGS and f not in flags:
            flags.append(f)

    return Analysis(verdict=verdict, scheme=scheme, flags=flags, extracted=extracted,
                    model=model, rule_strong=rules.strong)


def _defang(domain: str) -> str:
    """Делает ссылку некликабельной: kaspi.kz -> kaspi[.]kz"""
    return domain.replace(".", "[.]")


def format_reply(a: Analysis) -> str:
    parts = []
    if a.verdict == "unknown":
        parts.append("⚠️ <b>Не удалось проверить сообщение нейросетью.</b> По правилам явных признаков нет.\n"
                     "Если вас просят о деньгах, кодах или данных карты — это мошенники.")
        parts.append(FOOTER)
        return "\n\n".join(parts)

    parts.append(VERDICT_HEADERS[a.verdict])

    if a.verdict in ("scam", "suspicious") and a.scheme not in NOT_SCAM_SCHEMES:
        parts.append(f"<b>Схема:</b> {html.escape(SCHEME_LABELS[a.scheme])}")

    if a.flags and a.verdict in ("scam", "suspicious"):
        parts.append("<b>Признаки:</b>\n" + "\n".join(f"• {FLAGS[f]}" for f in a.flags[:5]))

    block = SCHEME_TEXTS.get(a.scheme)
    if block:
        parts.append(f"<b>Что происходит:</b> {block['what']}")
        parts.append("<b>Что делать:</b>\n" + "\n".join(f"• {d}" for d in block["do"]))
        if block.get("law"):
            parts.append(f"⚖️ {block['law']}")
    elif a.verdict == "no_signs":
        parts.append(NO_SIGNS_NOTE)

    if a.verdict in ("scam", "suspicious"):
        found = []
        found += [f"карта {m}" for m, _ in a.extracted.cards]
        found += [f"телефон {m}" for m, _ in a.extracted.phones]
        found += [f"счёт {m}" for m, _ in a.extracted.ibans]
        found += [f"сайт {_defang(d)}" for d in a.extracted.domains]
        if found:
            parts.append("🔎 <b>Найдено в сообщении:</b> " + html.escape(", ".join(found[:6])))

    parts.append(FOOTER)
    return "\n\n".join(parts)
