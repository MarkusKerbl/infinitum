import sys

if hasattr(sys, "set_int_max_str_digits"):
    sys.set_int_max_str_digits(0)

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from pathlib import Path

from backend.library import InfiniteLibrary, LibraryConfig

BASE_DIR = Path(__file__).resolve().parent.parent
app = FastAPI(title="INFINITUM", version="0.1.0")
app.mount("/static", StaticFiles(directory=BASE_DIR / "frontend"), name="static")

# Initial configuration; later the UI will let users create and save editions.
config = LibraryConfig()
library = InfiniteLibrary(config)


class SearchRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4096)


@app.get("/")
def home():
    return FileResponse(BASE_DIR / "frontend" / "index.html")


@app.get("/api/config")
def get_config():
    return {
        "alphabet": config.alphabet,
        "alphabet_size": len(config.alphabet),
        "page_length": config.page_length,
        "pages_per_book": config.pages_per_book,
        "seed": config.seed,
        "total_pages": str(library.total_pages),
    }


@app.post("/api/search")
def search(request: SearchRequest):
    try:
        return library.address_for_text(request.text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/book/{book}/page/{page}")
def get_page(book: str, page: int):
    try:
        book_number = int(book)
        return library.get_page(book_number, page)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
