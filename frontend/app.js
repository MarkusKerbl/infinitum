const textSearchForm = document.querySelector("#text-search-form");
const textSearchInput = document.querySelector("#text-search-input");
const textSearchButton = document.querySelector("#text-search-button");
const locationForm = document.querySelector("#location-form");
const bookInput = document.querySelector("#book-input");
const pageInput = document.querySelector("#page-input");
const openLocationButton = document.querySelector("#open-location-button");
const startMessage = document.querySelector("#start-message");
const startScreen = document.querySelector("#start-screen");
const result = document.querySelector("#result");

const pageContent = document.querySelector("#page-content");
const readerMessage = document.querySelector("#reader-message");
const pageJumpForm = document.querySelector("#page-jump-form");
const pageJumpInput = document.querySelector("#page-jump");
const previousButton = document.querySelector("#previous-page");
const nextButton = document.querySelector("#next-page");
const bookNumber = document.querySelector("#book-card-value");
const bookNumberScroll = document.querySelector(".book-number-scroll");
const copyBookButton = document.querySelector("#copy-book-button");
const bookCopyStatus = document.querySelector("#book-copy-status");
const changeLocationButton = document.querySelector("#change-location");

let currentBook = 0n;
let currentPage = 1;
let pagesPerBook = 410;
let totalPages = null;

async function loadConfig() {
  try {
    const response = await fetch("/api/config");
    if (!response.ok) throw new Error("Configuration unavailable");
    const config = await response.json();
    pagesPerBook = Number(config.pages_per_book);
    totalPages = BigInt(config.total_pages);
    pageInput.max = pagesPerBook;
    pageJumpInput.max = pagesPerBook;
    document.querySelector("#location-hint").textContent = `${pagesPerBook.toLocaleString("de-DE")} pages per book`;
  } catch {
    startMessage.textContent = "Could not load library configuration. Please restart the server.";
  }
}

function renderPageText(text, highlightPosition = null, highlightText = null) {
  pageContent.replaceChildren();

  // Each page is displayed as 40 fixed rows of exactly 80 source characters.
  const PAGE_LENGTH = 3200;
  const LINE_LENGTH = 80;
  const source = String(text ?? "");
  const displayText = source.slice(0, PAGE_LENGTH).padEnd(PAGE_LENGTH, " ");

  pageContent.classList.toggle("page-format-error", source.length !== PAGE_LENGTH);
  pageContent.setAttribute("aria-label", "Buchseite mit 40 Zeilen zu je 80 Zeichen");

  for (let rowIndex = 0; rowIndex < 40; rowIndex++) {
    const line = displayText.slice(rowIndex * LINE_LENGTH, (rowIndex + 1) * LINE_LENGTH);
    const row = document.createElement("div");
    row.className = "page-line";

    const number = document.createElement("span");
    number.className = "line-number";
    number.textContent = String(rowIndex + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");

    const content = document.createElement("span");
    content.className = "line-text";

    // Search positions are 1-based and refer to the complete page, not a row.
    // Build the highlight with text nodes so user text is never interpreted as HTML.
    const matchStart = Number(highlightPosition) - 1;
    const matchEnd = matchStart + String(highlightText ?? "").length;
    const rowStart = rowIndex * LINE_LENGTH;
    const rowEnd = rowStart + LINE_LENGTH;
    const overlapStart = Math.max(rowStart, matchStart);
    const overlapEnd = Math.min(rowEnd, matchEnd);

    if (highlightText && Number.isInteger(matchStart) && matchStart >= rowStart && overlapStart < overlapEnd) {
      const localStart = overlapStart - rowStart;
      const localEnd = overlapEnd - rowStart;
      if (localStart > 0) content.append(document.createTextNode(line.slice(0, localStart)));
      const mark = document.createElement("mark");
      mark.textContent = line.slice(localStart, localEnd);
      content.append(mark);
      if (localEnd < line.length) content.append(document.createTextNode(line.slice(localEnd)));
    } else if (highlightText && Number.isInteger(matchStart) && matchStart < rowStart && matchEnd > rowStart) {
      // A match can continue from the previous 80-character row.
      const localEnd = Math.min(LINE_LENGTH, matchEnd - rowStart);
      const mark = document.createElement("mark");
      mark.textContent = line.slice(0, localEnd);
      content.append(mark);
      if (localEnd < line.length) content.append(document.createTextNode(line.slice(localEnd)));
    } else {
      content.textContent = line;
    }

    row.append(number, content);
    pageContent.append(row);
  }
}

function updateReaderLabels(data, position = null) {
  bookNumber.textContent = data.book;
  bookNumber.dataset.fullValue = String(data.book);
  bookNumberScroll.scrollLeft = 0;
  bookCopyStatus.textContent = "";
  copyBookButton.textContent = "COPY";
  document.querySelector("#page-value").textContent = data.page;
  document.querySelector("#position-value").textContent = position ?? data.position ?? "—";
  pageJumpInput.value = data.page;
  previousButton.disabled = currentBook === 0n && currentPage === 1;
}

async function openPage(book, page, position = null, searchText = null) {
  readerMessage.textContent = "";
  previousButton.disabled = true;
  nextButton.disabled = true;

  try {
    const bookId = BigInt(String(book));
    if (bookId < 0n) throw new Error("Book number must be zero or greater.");
    if (!Number.isInteger(Number(page)) || Number(page) < 1 || Number(page) > pagesPerBook) {
      throw new Error(`Please enter a page between 1 and ${pagesPerBook}.`);
    }

    const response = await fetch(`/api/book/${bookId.toString()}/page/${Number(page)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Could not open this location.");

    currentBook = BigInt(data.book);
    currentPage = Number(data.page);
    updateReaderLabels(data, position);
    renderPageText(data.content, position, searchText);
    nextButton.disabled = false;
    previousButton.disabled = currentBook === 0n && currentPage === 1;
    // Keep the search and direct-access forms visible; show the reader below them.
    result.classList.remove("hidden");
    result.scrollIntoView({ behavior: "smooth", block: "start" });
    return true;
  } catch (error) {
    readerMessage.textContent = error.message;
    previousButton.disabled = currentBook === 0n && currentPage === 1;
    nextButton.disabled = false;
    return false;
  }
}


textSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  startMessage.textContent = "";
  const text = textSearchInput.value;
  if (!text.trim()) {
    startMessage.textContent = "Please enter a text to search for.";
    textSearchInput.focus();
    return;
  }

  textSearchButton.disabled = true;
  textSearchButton.textContent = "Searching…";
  try {
    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Text search failed.");

    const opened = await openPage(data.book, data.page, data.position, text);
    if (!opened) throw new Error(readerMessage.textContent || "Could not open the search result.");
  } catch (error) {
    startMessage.textContent = error.message;
  } finally {
    textSearchButton.disabled = false;
    textSearchButton.innerHTML = 'Search text <span>↗</span>';
  }
});

locationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  startMessage.textContent = "";
  const rawBook = bookInput.value.trim();
  const rawPage = pageInput.value.trim();

  if (!/^\d+$/.test(rawBook)) {
    startMessage.textContent = "Please enter a valid book number using digits only.";
    bookInput.focus();
    return;
  }
  if (!/^\d+$/.test(rawPage)) {
    startMessage.textContent = "Please enter a valid page number.";
    pageInput.focus();
    return;
  }

  openLocationButton.disabled = true;
  openLocationButton.textContent = "Opening…";
  const opened = await openPage(rawBook, Number(rawPage));
  if (!opened) {
    startMessage.textContent = readerMessage.textContent;
    readerMessage.textContent = "";
  }
  openLocationButton.disabled = false;
  openLocationButton.innerHTML = 'Open book <span>↗</span>';
});

previousButton.addEventListener("click", async () => {
  if (currentBook === 0n && currentPage === 1) return;
  let book = currentBook;
  let page = currentPage - 1;
  if (page < 1) {
    book -= 1n;
    page = pagesPerBook;
  }
  await openPage(book.toString(), page);
});

nextButton.addEventListener("click", async () => {
  let book = currentBook;
  let page = currentPage + 1;
  if (page > pagesPerBook) {
    book += 1n;
    page = 1;
  }
  await openPage(book.toString(), page);
});

pageJumpForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const page = Number(pageJumpInput.value);
  if (!Number.isInteger(page) || page < 1 || page > pagesPerBook) {
    readerMessage.textContent = `Please enter a page between 1 and ${pagesPerBook}.`;
    return;
  }
  await openPage(currentBook.toString(), page);
});

changeLocationButton.addEventListener("click", () => {
  // Return to the forms without leaving or replacing the current reader.
  startMessage.textContent = "";
  bookInput.value = currentBook.toString();
  pageInput.value = String(currentPage);
  bookInput.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.querySelector("#home-link").addEventListener("click", (event) => {
  event.preventDefault();
  startMessage.textContent = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
});

copyBookButton.addEventListener("click", async () => {
  const fullBookNumber = bookNumber.dataset.fullValue || bookNumber.textContent;
  if (!fullBookNumber || fullBookNumber === "—") return;

  try {
    await navigator.clipboard.writeText(fullBookNumber);
    copyBookButton.textContent = "COPIED";
    bookCopyStatus.textContent = "Full book number copied.";
  } catch {
    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = fullBookNumber;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    temporaryInput.select();
    const copied = document.execCommand("copy");
    temporaryInput.remove();
    copyBookButton.textContent = copied ? "COPIED" : "COPY";
    bookCopyStatus.textContent = copied
      ? "Full book number copied."
      : "Copy was not possible in this browser.";
  }

  window.setTimeout(() => { copyBookButton.textContent = "COPY"; }, 1800);
});

loadConfig();
