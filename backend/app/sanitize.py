"""Allowlist for stored HTML. It must cover everything the editor can produce."""

import nh3

ALLOWED_TAGS = {
    "p", "br", "h1", "h2", "h3", "ul", "ol", "li",
    "strong", "b", "em", "i", "u", "s",
    "blockquote", "pre", "code", "hr",
}  # fmt: skip


def clean_html(html: str) -> str:
    # Content written by one user runs in another's browser, so scripts,
    # event handlers and styles are removed before anything is stored.
    return nh3.clean(html, tags=ALLOWED_TAGS, attributes={"ol": {"start"}})
