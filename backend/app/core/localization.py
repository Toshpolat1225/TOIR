from typing import Literal

Locale = Literal["ru"]
SUPPORTED_LOCALES = ("ru",)


async def get_locale() -> Locale:
    return "ru"
