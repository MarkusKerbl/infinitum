# INFINITUM — Version 0.6.2

## Start on Windows 11

Open PowerShell in this folder and run:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
python -m uvicorn backend.main:app --reload
```

If PowerShell blocks activation, use this for the current terminal only:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Then open http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

## Important model notes

- The alphabet must contain unique characters.
- Each page is one fixed-length string over that alphabet.
- The complete universe contains `alphabet_size ** page_length` pages.
- A reversible affine permutation maps raw page values to displayed page addresses.
- Text search deterministically constructs a valid page containing the requested text and returns its book, page, and text position.
- This is an exact complete page space, not a stored random corpus.
- Configuration is currently fixed in `backend/main.py`; a later milestone will add configurable editions and persisted edition IDs.


## Version 0.3 – complete page space

INFINITUM represents the complete finite set of all pages of the configured
length over the configured alphabet. For alphabet size N and page length L,
the number of distinct pages is N^L. A reversible affine permutation maps
each page to exactly one numeric page address, so every address reconstructs
the same page on every request and every possible page occurs exactly once.

Pages are generated on demand; they are not stored as individual files.
The search endpoint deterministically constructs one fully populated page
containing the requested text, then calculates that page's address. This is
a direct constructive lookup, not a brute-force scan of all pages and not a
claim that there is only one occurrence of the text. A phrase may occur on
many pages in the complete library.

The default alphabet, page length, pages-per-book, and seed define an edition.
Changing any of them defines a different edition and therefore a different
address space.


## Version 0.4 – Buch- und Seitenformat

The default edition uses 410 pages per book and 3,200 characters per page.
Its alphabet contains a space, uppercase A–Z, lowercase a–z, and the
punctuation characters `.,;:!?'-` (61 unique symbols total).

Because 61^3200 produces addresses with more than 5,700 decimal digits,
the backend raises Python's integer string conversion safety limit to 10,000
digits. This is required to serialize and parse exact book addresses.

## Version 0.5.3 – Direkte Buch- und Seitennavigation

The book number is accepted as text so very long decimal addresses are not
limited by browser number precision. The reader provides previous/next
navigation, direct page jumps within the current book, and a button to return
to the start screen. The book number remains horizontally scrollable and can
be copied in full.

## Version 0.6.2

Die Startseite bietet jetzt zwei Wege in dieselbe Buchansicht:
- **Textsuche:** Einen Text eingeben; INFINITUM ermittelt eine passende Buch- und Seitenadresse und zeigt die Textposition an.
- **Direkter Zugriff:** Buchnummer und Seitenzahl eingeben, um eine bestimmte Seite unmittelbar zu öffnen.

Beide Funktionen verwenden dieselbe Leseransicht und die bestehende Seitennavigation.


### Version 0.6.2
- Search and direct-access forms remain visible after opening a result. The reader is displayed below them on the same page.
- “Back to search” and the INFINITUM logo scroll to the forms without hiding the currently opened book.


### Version 0.6.2
- Search result text is highlighted in the displayed page. The highlight also works when the match crosses an 80-character line boundary.
- Search and direct navigation remain on the same page.


### Version 0.6.3
- The start area is now as wide as the top bar and book reader. The search and direct-access panels align to the same content edges.
