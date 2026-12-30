import { useEffect, useState } from "react";
import { api, errorMessage, type User } from "./api";
import { Avatar, DocumentIcon } from "./ui";

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .users()
      .then(setUsers)
      .catch((err: unknown) => setError(errorMessage(err)));
  }, []);

  async function login(email: string) {
    setBusy(true);
    setError("");
    try {
      onLogin(await api.login(email));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <DocumentIcon />
      <h1>Ajaia Docs</h1>
      <p>Choose a demo account to continue. No password is needed.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!users && !error && <p className="muted">Loading accounts…</p>}
      <ul className="accounts">
        {users?.map((user) => (
          <li key={user.id}>
            <button disabled={busy} onClick={() => void login(user.email)}>
              <Avatar user={user} />
              <span className="person">
                <span>{user.name}</span>
                <span className="muted">{user.email}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">
        To see sharing from both sides, log in as a second account in a private window.
      </p>
    </main>
  );
}
