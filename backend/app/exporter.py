"""Turn stored document HTML into Markdown."""

from markdownify import MarkdownConverter


class _Converter(MarkdownConverter):
    def convert_u(self, el, text, parent_tags):
        # Markdown has no underline. Inline HTML is valid Markdown, and our
        # own importer reads it back.
        return f"<u>{text}</u>" if text else ""


def html_to_markdown(html: str) -> str:
    converter = _Converter(
        heading_style="ATX",
        bullets="-",
        newline_style="BACKSLASH",
        # Without this, typed text such as "# note" would turn into formatting.
        escape_misc=True,
    )
    return converter.convert(html).strip() + "\n"
