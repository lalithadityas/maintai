"""Local extraction and keyword matching for Copilot attachments."""

from __future__ import annotations

import re
from io import BytesIO
from typing import Dict, List, Set


MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
MAX_ATTACHMENT_COUNT = 5
MAX_TOTAL_ATTACHMENT_BYTES = 10 * 1024 * 1024
MAX_EXTRACTED_CHARACTERS = 16_000
MAX_PDF_PAGES = 20
MAX_IMAGE_PIXELS = 20_000_000
SUPPORTED_EXTENSIONS = {".txt", ".md", ".csv", ".pdf", ".png", ".jpg", ".jpeg", ".webp"}


class AttachmentProcessingError(Exception):
    def __init__(self, detail: str, status_code: int = 422):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


def extract_attachment_text(filename: str, content: bytes) -> str:
    extension = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    extension = f".{extension}"
    if extension not in SUPPORTED_EXTENSIONS:
        raise AttachmentProcessingError(
            "Supported attachments are TXT, MD, CSV, PDF, PNG, JPG, and WEBP files.",
            status_code=415,
        )
    if not content:
        raise AttachmentProcessingError(f"{filename} is empty.")

    if extension in {".txt", ".md", ".csv"}:
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise AttachmentProcessingError(f"{filename} must use UTF-8 encoding.") from exc
        if not text.strip():
            raise AttachmentProcessingError(f"{filename} contains no readable text.")
        return text

    if extension == ".pdf":
        from pypdf import PdfReader
        from pypdf.errors import PdfReadError

        try:
            reader = PdfReader(BytesIO(content), strict=True)
            if reader.is_encrypted:
                raise AttachmentProcessingError(f"{filename} is password-protected.")
            if len(reader.pages) > MAX_PDF_PAGES:
                raise AttachmentProcessingError(
                    f"{filename} exceeds the {MAX_PDF_PAGES}-page limit.",
                    status_code=413,
                )
            page_texts = []
            extracted_characters = 0
            for page in reader.pages:
                page_text = page.extract_text() or ""
                extracted_characters += len(page_text)
                if extracted_characters > MAX_EXTRACTED_CHARACTERS:
                    raise AttachmentProcessingError(
                        f"Extracted text from {filename} exceeds the "
                        f"{MAX_EXTRACTED_CHARACTERS}-character limit.",
                        status_code=413,
                    )
                page_texts.append(page_text)
            text = "\n".join(page_texts)
        except PdfReadError as exc:
            raise AttachmentProcessingError(f"{filename} is not a readable PDF.") from exc
        if not text.strip():
            raise AttachmentProcessingError(
                f"No selectable text was found in {filename}. Scanned PDFs are not OCR-processed."
            )
        return text

    from PIL import Image, UnidentifiedImageError
    import pytesseract
    from pytesseract import TesseractError, TesseractNotFoundError

    try:
        with Image.open(BytesIO(content)) as image:
            image_formats = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG", ".webp": "WEBP"}
            if image.format != image_formats[extension]:
                raise AttachmentProcessingError(f"{filename} does not match its image file extension.")
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise AttachmentProcessingError(
                    f"{filename} exceeds the {MAX_IMAGE_PIXELS // 1_000_000}-megapixel image limit.",
                    status_code=413,
                )
            image.load()
            text = pytesseract.image_to_string(image)
    except TesseractNotFoundError as exc:
        raise AttachmentProcessingError(
            "Image OCR requires the local Tesseract executable. Install Tesseract OCR and make sure "
            "tesseract.exe is available on PATH, then restart the backend.",
            status_code=503,
        ) from exc
    except TesseractError as exc:
        raise AttachmentProcessingError(f"Local OCR failed for {filename}.") from exc
    except (UnidentifiedImageError, OSError) as exc:
        raise AttachmentProcessingError(f"{filename} is not a readable image.") from exc

    if not text.strip():
        raise AttachmentProcessingError(f"Local OCR found no readable text in {filename}.")
    if len(text) > MAX_EXTRACTED_CHARACTERS:
        raise AttachmentProcessingError(
            f"Extracted text from {filename} exceeds the {MAX_EXTRACTED_CHARACTERS}-character limit.",
            status_code=413,
        )
    return text


def analyze_attachment_text(question: str, attachments: List[Dict[str, str]]) -> str:
    query_terms: Set[str] = {
        term
        for term in re.findall(r"[a-z0-9-]+", question.lower())
        if len(term) > 1 and term not in _STOP_WORDS
    }
    broad_question = not query_terms or any(
        phrase in question.lower()
        for phrase in ("summarize", "summary", "analyze", "analyse", "what is in", "review")
    )

    result = [
        "Files were processed locally. MaintAI currently searches extracted text by keyword; "
        "it does not provide free-form document understanding or visual image analysis.",
    ]
    for attachment in attachments:
        lines = [line.strip() for line in attachment["text"].splitlines() if line.strip()]
        result.append(f"\n{attachment['filename']} — {len(attachment['text'])} characters extracted")
        if broad_question:
            selected = lines[:5]
        else:
            ranked = [
                (sum(term in set(re.findall(r"[a-z0-9-]+", line.lower())) for term in query_terms), index, line)
                for index, line in enumerate(lines)
            ]
            selected = [
                line
                for score, _, line in sorted(ranked, key=lambda item: (-item[0], item[1]))
                if score > 0
            ][:5]
        if selected:
            result.extend(f"• {line[:400]}" for line in selected)
        else:
            result.append("No extracted lines matched the keywords in your question.")
        if attachment["filename"].lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            result.append("Image results are limited to words recognized by local OCR.")

    return "\n".join(result)


_STOP_WORDS = {
    "about",
    "analyze",
    "analyse",
    "attached",
    "can",
    "could",
    "does",
    "explain",
    "file",
    "files",
    "find",
    "for",
    "from",
    "give",
    "help",
    "how",
    "is",
    "me",
    "mentioned",
    "of",
    "please",
    "show",
    "summarize",
    "summary",
    "tell",
    "that",
    "the",
    "this",
    "what",
    "where",
    "which",
    "who",
    "with",
}
