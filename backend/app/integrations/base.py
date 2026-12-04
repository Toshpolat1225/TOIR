from dataclasses import dataclass


@dataclass(frozen=True)
class SourceObject:
    source: str
    external_id: str
    name: str | None
    number: str | None = None
    serial: str | None = None
    inventory: str | None = None
    model: str | None = None
    type: str | None = None

