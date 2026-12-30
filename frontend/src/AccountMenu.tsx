import { useId, useState } from "react";
import { errorMessage, type User } from "./api";
import { Avatar } from "./ui";

interface Props {
  user: User;
  onLogout: () => Promise<void>;
}

/** The browser's popover closes itself on Escape or a click elsewhere. */
export function AccountMenu({ user, onLogout }: Props) {
  const menuId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    setBusy(true);
    setError("");
    try {
      await onLogout();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="quiet account-button"
        popoverTarget={menuId}
        aria-label={`Account: ${user.name}`}
      >
        <Avatar user={user} />
      </button>
      <div id={menuId} popover="auto" className="account-menu">
        <Avatar user={user} />
        <strong>{user.name}</strong>
        <span className="muted">{user.email}</span>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy} onClick={() => void logout()}>Log out</button>
      </div>
    </>
  );
}
