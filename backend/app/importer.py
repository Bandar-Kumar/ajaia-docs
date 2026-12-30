"""Turn an uploaded .txt, .md or .docx file into HTML the editor supports."""

import re
import zipfile
from html import escape
from io import BytesIO
from pathlib import PurePosixPath

import mammoth
from markdown_it import MarkdownIt

from app.sanitize import clean_html

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
# A .docx is a zip, so a tiny upload could expand to fill the server's memory.
MAX_UNZIPPED_BYTES = 30 * 1024 * 1024

DOCX_STYLE_MAP = """
u => u
p[style-name='Title'] => h1:fresh
p[style-name='Subtitle'] => h2:fresh
"""

_BLOCK = r"</?(?:p|h[1-3]|ul|ol|li|blockquote|pre|hr)\b[^>]*>"
_SPACE_BEFORE_BLOCK = re.compile(rf"\s*\n\s*(?={_BLOCK})")
_SPACE_AFTER_BLOCK = re.compile(rf"({_BLOCK}|<br>)\n\s*")


class ImportFailed(Exception):
    """Carries a message that is safe to show to the user."""


def title_from_filename(filename: str) -> str:
    stem = PurePosixPath(filename.replace("\\", "/")).stem
    title = " ".join(re.sub(r"[\x00-\x1f\x7f]", " ", stem).split())
    return title[:200].strip() or "Imported document"


def file_to_html(filename: str, data: bytes) -> str:
    extension = PurePosixPath(filename.replace("\\", "/")).suffix.lower()
    converter = CONVERTERS.get(extension)
    if converter is None:
        raise ImportFailed("Unsupported file type. Use a .docx, .md or .txt file.")
    if not data:
        raise ImportFailed("This file is empty.")
    html = converter(data)
    # The editor offers three heading levels, so deeper ones become level 3.
    html = re.sub(r"<(/?)h[4-6]\b", r"<\1h3", html)
    html = clean_html(html)
    # The editor preserves spaces, so line breaks between blocks must go.
    html = _SPACE_AFTER_BLOCK.sub(r"\1", html)
    return _SPACE_BEFORE_BLOCK.sub("", html).strip()


def _decode(data: bytes) -> str:
    try:
        if data.startswith((b"\xff\xfe", b"\xfe\xff")):
            text = data.decode("utf-16")
        else:
            text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        # Older Windows programs save plain text in this encoding.
        text = data.decode("cp1252", errors="replace")
    if "\x00" in text:
        raise ImportFailed("This doesn't look like a text file.")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def _text_to_html(data: bytes) -> str:
    blocks = re.split(r"\n[ \t]*\n+", _decode(data).strip("\n"))
    return "".join(
        "<p>" + escape(block.strip("\n"), quote=False).replace("\n", "<br>") + "</p>"
        for block in blocks
    )


def _markdown_to_html(data: bytes) -> str:
    return MarkdownIt("commonmark").enable("strikethrough").render(_decode(data))


def _docx_to_html(data: bytes) -> str:
    try:
        with zipfile.ZipFile(BytesIO(data)) as archive:
            unzipped = sum(item.file_size for item in archive.infolist())
        if unzipped > MAX_UNZIPPED_BYTES:
            raise ImportFailed("This Word document is too large to import.")
        return mammoth.convert_to_html(
            BytesIO(data),
            style_map=DOCX_STYLE_MAP,
            # Images aren't supported, so don't spend memory encoding them.
            convert_image=lambda _image: [],
        ).value
    except ImportFailed:
        raise
    except Exception:
        # Corrupt files fail in many ways inside the parser. The cause is
        # dropped because it could quote the document's contents in logs.
        raise ImportFailed("This Word document couldn't be read.") from None


CONVERTERS = {
    ".txt": _text_to_html,
    ".md": _markdown_to_html,
    ".docx": _docx_to_html,
}
