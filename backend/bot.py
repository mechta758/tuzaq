"""Тұзақ: бот для граждан. Запуск: python bot.py"""
import asyncio
import io
import logging
import os
import re
from collections import defaultdict
from datetime import date

from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ChatAction, ParseMode
from aiogram.filters import Command, CommandStart
from aiogram.types import (CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup,
                           KeyboardButton, Message, ReplyKeyboardMarkup)
from dotenv import load_dotenv

from analyze import analyze, format_reply
from classifier import Classifier
from schemes import HELP_ALREADY_SCAMMED, MODE_PROMPTS, PRIVACY_TEXT, START_TEXT
from storage import log_check, user_hash
import hub

load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "").strip()
CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5").strip()
SALT = os.getenv("HASH_SALT", "tuzaq-change-me")
USER_DAILY_LIMIT = int(os.getenv("USER_DAILY_LIMIT", "30"))
DAILY_LIMIT = int(os.getenv("DAILY_LIMIT", "500"))
MAX_PDF_BYTES = 5 * 1024 * 1024  # 5 МБ: справки и письма — 1–3 страницы

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
router = Router()
classifier = Classifier(ANTHROPIC_API_KEY, CLAUDE_MODEL) if ANTHROPIC_API_KEY else None

BTN_CHECK = "🔍 Проверить сообщение"
BTN_JOB = "💼 Проверить подработку"
BTN_CALL = "📞 Мне позвонили"
BTN_HELP = "🆘 Меня уже обманули"
KEYBOARD = ReplyKeyboardMarkup(
    keyboard=[[KeyboardButton(text=BTN_CHECK), KeyboardButton(text=BTN_JOB)],
              [KeyboardButton(text=BTN_CALL), KeyboardButton(text=BTN_HELP)]],
    resize_keyboard=True,
)

user_mode: dict[int, str] = {}
pending: dict[int, dict] = {}  # последняя подозрительная проверка — ждёт согласия на передачу в МВД
SEND_KB = InlineKeyboardMarkup(inline_keyboard=[[
    InlineKeyboardButton(text="📨 Передать в МВД (Тұзақ)", callback_data="tz:send")]])
SEND_NOTE = ("\n\n<i>Можно передать это сообщение оператору МВД: передаются только текст "
             "и контакты отправителя, ваши имя и номер — нет.</i>")
USERNAME_RE = re.compile(r"(?<![\w@])@([A-Za-z][A-Za-z0-9_]{4,31})\b")
TME_RE = re.compile(r"(?:https?://)?t\.me/([A-Za-z][A-Za-z0-9_]{4,31})", re.IGNORECASE)


def contacts_of(message: Message, text: str, result) -> list:
    """Контакты мошенника: автор пересланного сообщения, @аккаунты, t.me, телефоны (маска)."""
    out = []
    origin = message.forward_origin
    sender = getattr(origin, "sender_user", None)
    if sender and sender.username:
        out.append("@" + sender.username)
    elif getattr(origin, "sender_user_name", None):
        out.append(f"имя отправителя: {origin.sender_user_name}")
    for u in USERNAME_RE.findall(text) + TME_RE.findall(text):
        if "@" + u not in out:
            out.append("@" + u)
    out += [m for m, _ in result.extracted.phones]
    return out
usage = {"day": date.today(), "total": 0, "per_user": defaultdict(int)}


def within_limits(user_id: int) -> bool:
    """Защита бюджета API: лимит проверок в день на пользователя и всего."""
    if usage["day"] != date.today():
        usage.update(day=date.today(), total=0, per_user=defaultdict(int))
    if usage["total"] >= DAILY_LIMIT or usage["per_user"][user_id] >= USER_DAILY_LIMIT:
        return False
    usage["total"] += 1
    usage["per_user"][user_id] += 1
    return True


@router.message(CommandStart())
async def cmd_start(message: Message):
    user_mode[message.from_user.id] = "check"
    await message.answer(START_TEXT, reply_markup=KEYBOARD)


@router.message(Command("privacy"))
async def cmd_privacy(message: Message):
    await message.answer(PRIVACY_TEXT)


@router.message(F.text == BTN_HELP)
async def btn_help(message: Message):
    await message.answer(HELP_ALREADY_SCAMMED)


@router.message(F.text.in_({BTN_CHECK, BTN_JOB, BTN_CALL}))
async def btn_mode(message: Message):
    mode = {BTN_CHECK: "check", BTN_JOB: "job", BTN_CALL: "call"}[message.text]
    user_mode[message.from_user.id] = mode
    await message.answer(MODE_PROMPTS[mode])


async def run_check(message: Message, text: str, image_bytes: bytes | None, input_type: str,
                    pdf_bytes: bytes | None = None):
    uid = message.from_user.id
    if not within_limits(uid):
        await message.answer("Лимит проверок на сегодня исчерпан. Попробуйте завтра.")
        return
    mode = user_mode.get(uid, "check")
    await message.bot.send_chat_action(message.chat.id, ChatAction.TYPING)
    result = await analyze(classifier, mode, text, SALT, image_bytes, pdf_bytes)
    if result.verdict in ("scam", "suspicious"):
        full = (text + "\n" + (result.model.transcript or "")).strip()
        pending[uid] = {"text": full, "verdict": result.verdict, "scheme": result.scheme,
                        "contacts": contacts_of(message, full, result)}
        await message.answer(format_reply(result) + SEND_NOTE, disable_web_page_preview=True,
                             reply_markup=SEND_KB)
    else:
        await message.answer(format_reply(result), disable_web_page_preview=True)
    try:
        log_check(uid, SALT, mode, input_type, result)
    except Exception as e:
        logging.warning("Не удалось записать журнал: %s", e)
    user_mode[uid] = "check"


@router.callback_query(F.data == "tz:send")
async def on_send(cb: CallbackQuery):
    item = pending.pop(cb.from_user.id, None)
    await cb.message.edit_reply_markup(reply_markup=None)
    if not item:
        await cb.answer("Заявка устарела — пришлите сообщение ещё раз", show_alert=True)
        return
    ticket_id = hub.add_ticket(user_hash(cb.from_user.id, SALT), item["verdict"], item["scheme"],
                               item["text"], item["contacts"])
    await cb.message.answer(f"✅ Заявка №{ticket_id} передана оператору МВД. Спасибо!\n"
                            "Если вы уже перевели деньги — нажмите «🆘 Меня уже обманули».")
    await cb.answer()
    if hub.notify_new_ticket:
        try:
            await hub.notify_new_ticket(ticket_id)
        except Exception as e:
            logging.warning("Не удалось уведомить оператора: %s", e)


@router.message(F.photo)
async def on_photo(message: Message):
    buf = io.BytesIO()
    await message.bot.download(message.photo[-1], destination=buf)
    await run_check(message, message.caption or "", buf.getvalue(), "photo")


@router.message(F.document)
async def on_document(message: Message):
    doc = message.document
    name = (doc.file_name or "").lower()
    if doc.mime_type == "application/pdf" or name.endswith(".pdf"):
        if (doc.file_size or 0) > MAX_PDF_BYTES:
            await message.answer("Файл слишком большой. Пришлите скриншот нужной страницы.")
            return
        buf = io.BytesIO()
        await message.bot.download(doc, destination=buf)
        await run_check(message, message.caption or "", None, "pdf", pdf_bytes=buf.getvalue())
    elif name.endswith(".apk"):
        # файл не скачиваем и не открываем: достаточно имени
        await run_check(message, f"Мне прислали файл {name}. " + (message.caption or ""), None, "apk")
    else:
        await message.answer("Пришлите скриншот как фото, PDF-документ или вставьте текст сообщения.")


@router.message(F.text)
async def on_text(message: Message):
    input_type = "forward" if message.forward_origin else "text"
    await run_check(message, message.text, None, input_type)


def build():
    if not BOT_TOKEN:
        raise SystemExit("Нет BOT_TOKEN в файле .env")
    if not classifier:
        logging.warning("Нет ANTHROPIC_API_KEY: бот работает только на правилах")
    bot = Bot(BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dp = Dispatcher()
    dp.include_router(router)
    return bot, dp


async def main():
    bot, dp = build()
    logging.info("Бот запущен. Модель: %s. Остановить: Ctrl+C", CLAUDE_MODEL)
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
