"""Детерминированная часть: извлечение реквизитов и жёсткие правила.

Работает без нейросети и бесплатно. Если сильное правило сработало,
бот скажет «похоже на мошенничество», даже если модель ошиблась.
"""
import hashlib
import re
from dataclasses import dataclass, field
from urllib.parse import urlparse

# ---------- извлечение реквизитов ----------

CARD_RE = re.compile(r"(?<![\d*])(?:\d[ \-]?){12,18}\d(?![\d*])")
PHONE_RE = re.compile(r"(?<!\d)(?:\+7|8)[\s\-(]*7\d{2}[\s\-)]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}(?!\d)")
IBAN_RE = re.compile(r"\bKZ\d{2}(?:\s?[A-Z0-9]){16}\b", re.IGNORECASE)
URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"«»\[\]]+"
    r"|\b[a-z0-9\-]+(?:\.[a-z0-9\-]+)*\.(?:kz|com|ru|net|org|cfd|top|xyz|icu|click|link|shop|site|online|info|me|ly|cc|app)\b[^\s<>\"«»\[\]]*",
    re.IGNORECASE,
)

# официальные домены: бренд в адресе на чужом домене = поддельный сайт
OFFICIAL_DOMAINS = {
    "kaspi.kz", "halykbank.kz", "homebank.kz", "egov.kz", "gov.kz", "kazpost.kz", "post.kz",
    "kaztoll.kz", "bcc.kz", "forte.kz", "freedombank.kz", "jusan.kz", "olx.kz", "krisha.kz",
    "qoldau.kz", "kolesa.kz", "wildberries.ru", "ozon.ru", "zoom.us", "zoom.com",
    "telegram.org", "t.me", "whatsapp.com", "apple.com", "icloud.com",
}
BRANDS = ["kaspi", "halyk", "egov", "kazpost", "kaztoll", "forte", "freedom", "jusan", "olx", "krisha", "gov",
          "zoom", "telegram", "whatsapp", "icloud", "apple"]
SHORTENERS = {"bit.ly", "tinyurl.com", "clck.ru", "cutt.ly", "t.ly", "is.gd", "goo.su", "u.to"}
RISKY_TLDS = {"cfd", "top", "xyz", "icu", "click", "link", "shop", "site", "online", "cc"}


def luhn_ok(num: str) -> bool:
    total, alt = 0, False
    for ch in reversed(num):
        d = int(ch)
        if alt:
            d *= 2
            if d > 9:
                d -= 9
        total += d
        alt = not alt
    return total % 10 == 0


def _hash(value: str, salt: str) -> str:
    return hashlib.sha256((salt + value).encode("utf-8")).hexdigest()[:16]


def _registered_domain(host: str) -> str:
    parts = host.lower().strip(".").split(".")
    return ".".join(parts[-2:]) if len(parts) >= 2 else host.lower()


@dataclass
class Extracted:
    cards: list = field(default_factory=list)    # [(маска, хеш)]
    phones: list = field(default_factory=list)
    ibans: list = field(default_factory=list)
    domains: list = field(default_factory=list)  # только домен, без пути


def refang(text: str) -> str:
    """Обезвреженные адреса вида site[.]kz или hxxp:// превращаем обратно в обычные."""
    text = re.sub(r"\[\.\]|\(\.\)|\[dot\]", ".", text, flags=re.IGNORECASE)
    return re.sub(r"\bhxxp", "http", text, flags=re.IGNORECASE)


def extract(text: str, salt: str) -> Extracted:
    out = Extracted()
    for m in CARD_RE.finditer(text):
        digits = re.sub(r"\D", "", m.group())
        if 13 <= len(digits) <= 19 and luhn_ok(digits):
            mask = f"{digits[:4]} {digits[4:6]}** **** {digits[-4:]}"
            out.cards.append((mask, _hash(digits, salt)))
    for m in PHONE_RE.finditer(text):
        digits = re.sub(r"\D", "", m.group())
        norm = "+7" + digits[-10:]
        mask = f"+7 {norm[2:5]} *** {norm[-4:-2]} {norm[-2:]}"
        out.phones.append((mask, _hash(norm, salt)))
    for m in IBAN_RE.finditer(text):
        iban = re.sub(r"\s", "", m.group()).upper()
        out.ibans.append((iban[:6] + "**********" + iban[-4:], _hash(iban, salt)))
    for m in URL_RE.finditer(refang(text)):
        raw = m.group().rstrip(".,;:!?)»")
        try:
            host = urlparse(raw if "://" in raw else "http://" + raw).hostname or ""
        except ValueError:  # кривой адрес в тексте не должен ронять бота
            continue
        if host and host not in out.domains:
            out.domains.append(host)
    return out


# ---------- жёсткие правила ----------

# Отрицания вида «никому не сообщайте код» не должны срабатывать как просьба
NEGATION_RE = re.compile(r"(никому|никогда|\bне\b|запрещ|ешкімге|айтпаңыз|бермеңіз)", re.IGNORECASE)

STRONG_PATTERNS = {
    "apk_file": [r"\.apk\b"],
    "code_request": [
        r"(продикту|назов|скажи|скажит|сообщит|отправьт|пришлит|перешлит|скинь)\w*\s+(мне\s+|нам\s+)?(пожалуйста\s+)?(этот\s+|ваш\s+|его\s+)?(код|цифр)",
        r"код\w*[^.!?\n]{0,40}(надо|нужно|необходимо)\s+(его\s+)?(назвать|сказать|продиктовать|сообщить)",
        r"(надо|нужно|необходимо)\s+(его\s+)?(назвать|сказать|продиктовать|сообщить)\s+(этот\s+)?код",
        r"кодты\s+(айтыңыз|жіберіңіз|айт|жібер)",
    ],
    "safe_account": [
        r"(безопасн|резервн|защищ[её]нн|доверенн)\w*\s+(сч[её]т|кош[её]л|карт)",
        r"қауіпсіз\s+шот",
    ],
    "remote_access": [
        r"демонстраци\w*\s+экран", r"(включите|включи)\s+экран", r"\banydesk\b", r"\brustdesk\b",
        r"\bteamviewer\b", r"quicksupport", r"(установите|скачайте|установи|скачай)\s+(это\s+|наше\s+)?приложени",
    ],
    "dropper_signs": [
        r"при[её]м\w*\s+платеж", r"принимать\s+(платеж|перевод|деньг)", r"аренд\w*\s+(банковск\w*\s+)?карт",
        r"сда(ть|й|йте)\s+карт\w*\s+в\s+аренду", r"куплю\s+(ваши\s+)?(банковские\s+)?карт", r"финансов\w*\s+агент",
        r"оператор\w*\s+(по\s+)?платеж", r"процент\w*\s+(с|от)\s+(перевод|оборот|суммы)",
        r"оформ\w*\s+карт\w*\s+(на\s+себя|на\s+ваше\s+имя|для\s+нас|для\s+криптобирж)",
        r"переводи\w*\s+(дальше|остальное)", r"оставляе\w*\s+себе",
    ],
    "reply_trick": [r"ответьте\s+[«\"]?\s*[yй]\s*[»\"]?", r"[«\"]\s*й\s*[»\"]\s+деп\s+жауап"],
}

SOFT_PATTERNS = {
    "authority_pressure": [r"\bкнб\b", r"нацбанк", r"национальн\w*\s+банк", r"следовател", r"прокуратур",
                           r"киберпол", r"\bафм\b", r"финансов\w*\s+мониторинг", r"антикор", r"служб\w*\s+безопасност"],
    "urgency_threat": [r"срочно", r"в\s+срочном\s+порядке", r"немедленно", r"уголовн\w*\s+дел", r"\bарест",
                       r"заблокир", r"отключ\w*\s+номер"],
    "too_good": [r"вы\s+выиграли", r"выигрыш", r"положена\s+выплат", r"компенсаци", r"л[её]гк\w*\s+заработ",
                 r"\d+\s*(000|тыс)\w*\s*(тенге|тг|₸)?\s*в\s+день"],
    "prepayment": [r"предоплат", r"оплатите\s+(доставку|бронь|комисси)"],
    "new_number_relative": [r"(это\s+я|мой\s+новый\s+номер|новый\s+номер)", r"жаңа\s+н[өо]мір"],
    "secrecy": [r"никому\s+не\s+говорите", r"не\s+кладите\s+трубку", r"положишь\s+трубку"],
    "money_transfer_request": [r"(переведите|перевести|закиньте|оплатите)\s"],
}


def _hits(text: str, patterns: list) -> bool:
    for p in patterns:
        for m in re.finditer(p, text, flags=re.IGNORECASE):
            window = text[max(0, m.start() - 40):m.start()]
            if not NEGATION_RE.search(window):
                return True
    return False


@dataclass
class RuleResult:
    strong: list
    soft: list

    @property
    def verdict(self) -> str:
        if self.strong:
            return "scam"
        if len(self.soft) >= 2:
            return "suspicious"
        return "no_signs"


def check_links(domains: list) -> bool:
    """True, если есть подозрительная ссылка: бренд на чужом домене, сокращатель, рискованная зона."""
    for host in domains:
        reg = _registered_domain(host)
        tld = reg.rsplit(".", 1)[-1]
        if reg in SHORTENERS or tld in RISKY_TLDS:
            return True
        if reg not in OFFICIAL_DOMAINS and any(b in host for b in BRANDS):
            return True
    return False


def apply_rules(text: str, extracted: Extracted) -> RuleResult:
    t = text.lower().replace("ё", "е")
    strong, soft = [], []
    for flag, pats in STRONG_PATTERNS.items():
        if _hits(t, pats):
            strong.append("suspicious_link" if flag == "reply_trick" else flag)
    if check_links(extracted.domains) and "suspicious_link" not in strong:
        strong.append("suspicious_link")
    for flag, pats in SOFT_PATTERNS.items():
        if _hits(t, pats):
            soft.append(flag)
    return RuleResult(strong=sorted(set(strong)), soft=sorted(set(soft)))
