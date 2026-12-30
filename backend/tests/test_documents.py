import pytest


@pytest.fixture
def ava(login):
    return login("ava")


@pytest.fixture
def ben(login):
    return login("ben")


@pytest.fixture
def chloe(login):
    return login("chloe")


@pytest.fixture
def doc(ava):
    return ava.post("/api/documents", json={"title": "Plan"}).json()


@pytest.fixture
def url(doc):
    return f"/api/documents/{doc['id']}"


def share(client, url, name):
    return client.post(f"{url}/shares", json={"email": f"{name}@example.com"})


def test_edit_rename_and_reopen(ava, doc, url) -> None:
    html = "<h1>Hi</h1><p><strong>b</strong><em>i</em><u>u</u></p><ol start=\"3\"><li><p>x</p></li></ol>"
    saved = ava.patch(url, json={"version": 1, "title": " New ", "content": html})
    assert saved.status_code == 200
    reopened = ava.get(url).json()
    assert reopened == saved.json()
    assert (reopened["title"], reopened["content"]) == ("New", html)
    assert reopened["version"] == 2


def test_unsafe_html_is_removed(ava, url) -> None:
    html = '<p onclick="x()">ok</p><script>alert(1)</script><img src=x onerror=x()>'
    ava.patch(url, json={"version": 1, "content": html})
    assert ava.get(url).json()["content"] == "<p>ok</p>"


def test_nul_characters_do_not_break_saving(ava, url) -> None:
    saved = ava.patch(url, json={"version": 1, "content": "<p>a\x00b</p>"})
    assert saved.status_code == 200
    assert "\x00" not in saved.json()["content"]


def test_stale_save_conflicts_and_keeps_first_edit(ava, ben, url) -> None:
    share(ava, url, "ben")
    first = ava.patch(url, json={"version": 1, "content": "<p>ava</p>"})
    second = ben.patch(url, json={"version": 1, "content": "<p>ben</p>"})
    assert (first.status_code, second.status_code) == (200, 409)
    assert ava.get(url).json()["content"] == "<p>ava</p>"


@pytest.mark.parametrize(
    "body",
    [
        {"version": 1},
        {"version": 1, "title": "   "},
        {"version": 1, "title": "x" * 201},
        {"version": 1, "title": "a\x00b"},
        {"version": 1, "content": "x" * 1_000_001},
        {"title": "No version"},
    ],
)
def test_invalid_updates_are_rejected(ava, url, body) -> None:
    assert ava.patch(url, json=body).status_code == 422


def test_stranger_has_no_access(ava, chloe, url) -> None:
    assert chloe.get("/api/documents").json() == []
    assert chloe.get(url).status_code == 404
    assert chloe.patch(url, json={"version": 1, "title": "x"}).status_code == 404
    assert chloe.delete(url).status_code == 404
    assert chloe.get(f"{url}/shares").status_code == 404
    assert share(chloe, url, "chloe").status_code == 404


def test_shared_user_can_open_and_edit(ava, ben, url) -> None:
    assert ben.get(url).status_code == 404
    assert share(ava, url, "ben").status_code == 201
    assert [u["email"] for u in ben.get(f"{url}/shares").json()] == ["ben@example.com"]
    assert ben.patch(url, json={"version": 1, "content": "<p>b</p>"}).status_code == 200
    assert ava.get(url).json()["content"] == "<p>b</p>"


def test_list_distinguishes_owned_from_shared(ava, ben, url) -> None:
    share(ava, url, "ben")
    ben.post("/api/documents", json={})
    listed = {d["title"]: d for d in ben.get("/api/documents").json()}
    assert listed["Plan"]["role"] == "editor"
    assert listed["Plan"]["owner"]["email"] == "ava@example.com"
    assert listed["Untitled document"]["role"] == "owner"


def test_collaborator_cannot_share_unshare_or_delete(ava, ben, url) -> None:
    ben_id = share(ava, url, "ben").json()["id"]
    assert share(ben, url, "chloe").status_code == 403
    assert ben.delete(f"{url}/shares/{ben_id}").status_code == 403
    assert ben.delete(url).status_code == 403


def test_unshare_removes_access(ava, ben, url) -> None:
    ben_id = share(ava, url, "ben").json()["id"]
    assert ava.delete(f"{url}/shares/{ben_id}").status_code == 204
    assert ben.get(url).status_code == 404
    assert ava.delete(f"{url}/shares/{ben_id}").status_code == 404


def test_invalid_shares_are_rejected(ava, url) -> None:
    assert share(ava, url, "nobody").status_code == 404
    assert share(ava, url, "ava").status_code == 400
    assert share(ava, url, "ben").status_code == 201
    assert share(ava, url, "ben").status_code == 409


def test_owner_can_delete_a_shared_document(ava, ben, url) -> None:
    share(ava, url, "ben")
    assert ava.delete(url).status_code == 204
    assert ava.get(url).status_code == 404
    assert ben.get("/api/documents").json() == []
