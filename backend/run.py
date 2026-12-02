"""Тұзақ: запуск обоих ботов и веб-панели в одном процессе с общей базой заявок.

- «Тұзақ тексеру» (bot.py) — для граждан;
- «Айгерим» (agent.py) — агент-приманка и Telegram-пульт оператора МВД;
- веб-панель оператора (web.py) — если задан PANEL_PASSWORD.
Запуск: python run.py  (на Railway — стартовая команда сервиса)
"""
import asyncio
import logging

import agent
import bot
import web


async def main():
    citizen_bot, citizen_dp = bot.build()
    agent_bot, agent_dp = agent.build()
    runner = await web.start()
    logging.info("Запущены оба бота: «Тұзақ тексеру» и «Айгерим»%s. Модель: %s. Остановить: Ctrl+C",
                 " и веб-панель" if runner else "", bot.CLAUDE_MODEL)
    try:
        await asyncio.gather(
            citizen_dp.start_polling(citizen_bot, handle_signals=False),
            agent_dp.start_polling(agent_bot, handle_signals=False),
        )
    finally:
        if runner:
            await runner.cleanup()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Остановлено")
