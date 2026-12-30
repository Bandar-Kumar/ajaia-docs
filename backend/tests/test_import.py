from io import BytesIO

import pytest
from docx import Document as WordDocument

import app.importer as importer


@pytest.fixture
def upload(login):
    ava = login("ava")

    def _upload(name: str, data: bytes):
        return ava.post("/api/documents/import", files={"file": (name, data)})

    return _upload


def make_docx() -> bytes:
    word = WordDocument()
    word.add_heading("Launch", level=1)
    word.add_heading("Deep", level=5)
    paragraph = word.add_paragraph("Plain ")
    paragraph.add_run("bold").bold = True
    paragraph.add_run("italic").italic = True
    paragraph.add_run("under").underline = True
    word.add_paragraph("bullet", style="List Bullet")
    word.add_paragraph("number", style="List Number")
    word.add_table(rows=1, cols=2).cell(0, 1).text = "cell"
    buffer = BytesIO()
    word.save(buffer)
    return buffer.getvalue()


def test_import_docx_keeps_formatting(upload) -> None:
    response = upload("Q1 plan.docx", make_docx())
    assert response.status_code == 201
    document = response.json()
    assert (document["title"], document["role"]) == ("Q1 plan", "owner")
    for expected in (
        "<h1>Launch</h1>",
        "<h3>Deep</h3>",
        "Plain <strong>bold</strong><em>italic</em><u>under</u>",
        "<ul><li>bullet</li></ul>",
        "<ol><li>number</li></ol>",
        "<p>cell</p>",
    ):
        assert expected in document["content"]


def test_import_markdown(upload) -> None:
    source = b"# Hi\n\n**b** and\n*i*\n\n- one\n- two\n\n#### Deep\n\n<script>x()</script>\n"
    assert upload("notes.md", source).json()["content"] == (
        "<h1>Hi</h1><p><strong>b</strong> and\n<em>i</em></p>"
        "<ul><li>one</li><li>two</li></ul><h3>Deep</h3>"
    )


def test_import_text_is_escaped_and_keeps_lines(upload) -> None:
    content = upload("a.TXT", b"one <b>\r\ntwo\r\n\r\nthree").json()["content"]
    assert content == "<p>one &lt;b&gt;<br>two</p><p>three</p>"


@pytest.mark.parametrize("encoding", ["utf-8", "utf-8-sig", "utf-16", "cp1252"])
def test_text_encodings(upload, encoding) -> None:
    content = upload("a.txt", "café".encode(encoding)).json()["content"]
    assert content == "<p>café</p>"


@pytest.mark.parametrize(
    ("name", "data", "status"),
    [
        ("a.pdf", b"x", 422),
        ("noextension", b"x", 422),
        ("empty.txt", b"", 422),
        ("binary.txt", b"a\x00b", 422),
        ("corrupt.docx", b"not a zip", 422),
        ("big.txt", b"x" * (importer.MAX_UPLOAD_BYTES + 1), 413),
        ("long.txt", b"x" * 1_500_000, 413),
    ],
)
def test_bad_files_are_rejected_with_a_message(upload, name, data, status) -> None:
    response = upload(name, data)
    assert response.status_code == status
    assert isinstance(response.json()["detail"], str)


def test_docx_that_expands_too_far_is_rejected(upload, monkeypatch) -> None:
    monkeypatch.setattr(importer, "MAX_UNZIPPED_BYTES", 100)
    assert "too large" in upload("a.docx", make_docx()).json()["detail"]


def test_import_requires_login(client) -> None:
    files = {"file": ("a.txt", b"x")}
    assert client.post("/api/documents/import", files=files).status_code == 401
