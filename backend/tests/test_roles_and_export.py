import pytest
from sqlalchemy import text

from app.db import init_db
from app.exporter import html_to_markdown
from app.importer import file_to_html


@pytest.fixture
def ava(login):
    return login("ava")


@pytest.fixture
def ben(login):
    return login("ben")


@pytest.fixture
def url(ava):
    document = ava.post("/api/documents", json={"title": "Plan"}).json()
    return f"/api/documents/{document['id']}"


def share(client, url, role):
    body = {"email": "ben@example.com", "role": role}
    return client.post(f"{url}/shares", json=body)


def test_viewer_can_read_but_not_change_anything(ava, ben, url) -> None:
    shared = share(ava, url, "viewer").json()
    assert shared["role"] == "viewer"
    assert ben.get(url).json()["role"] == "viewer"
    assert ben.get("/api/documents").json()[0]["role"] == "viewer"
    assert ben.patch(url, json={"version": 1, "title": "x"}).status_code == 403
    assert ben.patch(url, json={"version": 1, "content": "x"}).status_code == 403
    assert ben.delete(url).status_code == 403
    own_share = f"{url}/shares/{shared['id']}"
    assert ben.patch(own_share, json={"role": "editor"}).status_code == 403
    assert ava.get(url).json()["version"] == 1


def test_role_change_takes_effect_immediately(ava, ben, url) -> None:
    ben_share = f"{url}/shares/{share(ava, url, 'viewer').json()['id']}"
    assert ava.patch(ben_share, json={"role": "editor"}).json()["role"] == "editor"
    assert ben.patch(url, json={"version": 1, "title": "x"}).status_code == 200
    ava.patch(ben_share, json={"role": "viewer"})
    assert ben.patch(url, json={"version": 2, "title": "y"}).status_code == 403
    assert ava.get(f"{url}/shares").json()[0]["role"] == "viewer"


def test_invalid_role_changes_are_rejected(ava, url) -> None:
    assert share(ava, url, "owner").status_code == 422
    assert ava.patch(f"{url}/shares/2", json={"role": "viewer"}).status_code == 404


def test_old_database_is_upgraded_and_keeps_shares(app, ava, ben, url) -> None:
    share(ava, url, "viewer")
    with app.state.engine.begin() as connection:
        connection.execute(text("ALTER TABLE document_shares DROP COLUMN role"))
    init_db(app.state.engine)
    init_db(app.state.engine)  # running it again must be harmless
    assert ben.get(url).json()["role"] == "editor"


def test_export_follows_read_access(ava, ben, login, url) -> None:
    ava.patch(url, json={"version": 1, "content": "<h1>Café</h1>"})
    assert ben.get(f"{url}/markdown").status_code == 404
    share(ava, url, "viewer")
    response = ben.get(f"{url}/markdown")
    assert response.headers["content-type"] == "text/markdown; charset=utf-8"
    assert response.content.decode() == "# Café\n"
    assert login("chloe").get(f"{url}/markdown").status_code == 404


@pytest.mark.parametrize(
    "html",
    [
        "<h1>A</h1><h2>B</h2><h3>C</h3>",
        "<p>x <strong>b</strong> <em>i</em> <u>u</u> <s>s</s></p>",
        "<p><em><strong>both</strong></em> and <strong><u>two</u></strong></p>",
        "<p>one<br>two</p>",
        "<p># not a heading</p><p>1. not a list</p><p>- nor this</p>",
        "<p>a * b * c _d_ `e` &lt;b&gt; [f](g) \\ h</p>",
        "<blockquote><p>quoted</p></blockquote>",
    ],
)
def test_markdown_round_trip(html) -> None:
    markdown = html_to_markdown(html)
    assert file_to_html("a.md", markdown.encode()) == html


def test_lists_survive_a_round_trip() -> None:
    # The shape the editor stores: every item holds a paragraph.
    html = (
        "<ul><li><p>one</p><ul><li><p>nested</p></li></ul></li>"
        "<li><p>two</p></li></ul>"
        '<ol start="3"><li><p>three</p></li><li><p>four</p></li></ol>'
    )
    markdown = html_to_markdown(html)
    again = file_to_html("a.md", markdown.encode())
    assert again.replace("<p>", "").replace("</p>", "") == html.replace(
        "<p>", ""
    ).replace("</p>", "")


def test_empty_document_exports() -> None:
    assert html_to_markdown("") == "\n"
