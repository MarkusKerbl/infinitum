"""Mathematically complete, addressable page space for INFINITUM.

Every possible page of length L over an alphabet of size N is represented
exactly once. Pages are reconstructed on demand from their addresses; they
are not stored. A reversible affine permutation changes address order without
changing completeness. Text lookup constructs one deterministic valid page
containing the phrase; it does not brute-force enumerate the entire universe.
"""
from __future__ import annotations

from dataclasses import dataclass
from math import gcd
from hashlib import sha256
import sys

# 3,200-character pages produce book addresses longer than Python's
# default 4,300-digit integer/string conversion limit.
if hasattr(sys, "set_int_max_str_digits"):
    sys.set_int_max_str_digits(10_000)


@dataclass(frozen=True)
class LibraryConfig:
    alphabet: str = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,;:!?'-"
    page_length: int = 3200
    pages_per_book: int = 410
    seed: str = "INFINITUM-001"

    def validate(self) -> None:
        if len(self.alphabet) < 2:
            raise ValueError("Der Zeichensatz muss mindestens 2 Zeichen enthalten.")
        if len(set(self.alphabet)) != len(self.alphabet):
            raise ValueError("Der Zeichensatz darf keine doppelten Zeichen enthalten.")
        if self.page_length < 1 or self.page_length > 4096:
            raise ValueError("Die Seitenlänge muss zwischen 1 und 4096 liegen.")
        if self.pages_per_book < 1 or self.pages_per_book > 1_000_000:
            raise ValueError("Seiten pro Buch müssen zwischen 1 und 1.000.000 liegen.")
        if not self.seed:
            raise ValueError("Der Seed darf nicht leer sein.")


class InfiniteLibrary:
    def __init__(self, config: LibraryConfig):
        config.validate()
        self.config = config
        self.base = len(config.alphabet)
        self.total_pages = self.base ** config.page_length
        self.multiplier, self.offset = self._permutation_parameters()

    def _permutation_parameters(self) -> tuple[int, int]:
        # gcd(a, base**L) == 1 iff gcd(a, base) == 1.
        digest = sha256(self.config.seed.encode("utf-8")).digest()
        candidate = int.from_bytes(digest[:8], "big") % 100_000 + 1
        while gcd(candidate, self.base) != 1:
            candidate += 1
        offset = int.from_bytes(digest[8:24], "big") % self.total_pages
        return candidate, offset

    def _to_digits(self, number: int) -> str:
        chars = self.config.alphabet
        out = [chars[0]] * self.config.page_length
        for i in range(self.config.page_length - 1, -1, -1):
            number, rem = divmod(number, self.base)
            out[i] = chars[rem]
        if number:
            raise ValueError("Seitennummer liegt außerhalb des Universums.")
        return "".join(out)

    def _from_text(self, text: str) -> int:
        lookup = {char: i for i, char in enumerate(self.config.alphabet)}
        value = 0
        for char in text:
            if char not in lookup:
                raise ValueError(f"Zeichen {char!r} ist nicht im Zeichensatz enthalten.")
            value = value * self.base + lookup[char]
        return value

    def page_text(self, address: int) -> str:
        if not 0 <= address < self.total_pages:
            raise ValueError("Seitenadresse liegt außerhalb des Universums.")
        # Invert address = (a * raw + b) mod M.
        inverse = pow(self.multiplier, -1, self.total_pages)
        raw = ((address - self.offset) * inverse) % self.total_pages
        return self._to_digits(raw)

    def _deterministic_page_for_text(self, text: str) -> tuple[str, int]:
        """Build one fully populated, deterministic page containing text.

        This does not enumerate or physically search the universe. It selects
        one valid page containing the requested phrase. The page itself is
        still a member of the complete page space, and the address permutation
        remains bijective across every possible page.
        """
        length = self.config.page_length
        available_positions = length - len(text) + 1
        if available_positions < 1:
            raise ValueError("Der Suchtext ist länger als eine Seite.")

        seed_material = (
            self.config.seed + "\\0INFINITUM-SEARCH\\0" + text
        ).encode("utf-8")
        digest = sha256(seed_material).digest()
        position = int.from_bytes(digest[:8], "big") % available_positions

        # Expand a deterministic byte stream into valid alphabet indices.
        # Repeated SHA-256 blocks make the surrounding page reproducible.
        filler = []
        counter = 0
        while len(filler) < length - len(text):
            block = sha256(seed_material + counter.to_bytes(8, "big")).digest()
            filler.extend(self.config.alphabet[b % self.base] for b in block)
            counter += 1
        filler = filler[:length - len(text)]

        prefix_length = position
        suffix_length = length - prefix_length - len(text)
        page = (
            "".join(filler[:prefix_length])
            + text
            + "".join(filler[prefix_length:prefix_length + suffix_length])
        )
        return page, position + 1

    def address_for_text(self, text: str) -> dict:
        if not text:
            raise ValueError("Bitte einen Suchtext eingeben.")
        if len(text) > self.config.page_length:
            raise ValueError("Der Suchtext ist länger als eine Seite.")

        page_text, position = self._deterministic_page_for_text(text)
        raw = self._from_text(page_text)
        address = (self.multiplier * raw + self.offset) % self.total_pages
        book, page = divmod(address, self.config.pages_per_book)
        return {
            "text": text,
            "book": str(book),
            "page": page + 1,
            "page_index": str(address),
            "position": position,
            "address": f"Book {book} / Page {page + 1}",
        }

    def get_page(self, book: int, page: int) -> dict:
        if book < 0 or page < 1 or page > self.config.pages_per_book:
            raise ValueError("Ungültige Buch- oder Seitenadresse.")
        address = book * self.config.pages_per_book + (page - 1)
        if address >= self.total_pages:
            raise ValueError("Diese Adresse liegt außerhalb des Universums.")
        return {
            "book": str(book),
            "page": page,
            "page_index": str(address),
            "content": self.page_text(address),
        }
