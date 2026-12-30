import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import type { User } from "./api";

const ICONS = {
  undo: "M9 14 4 9l5-5M4 9h10a5.5 5.5 0 0 1 0 11h-3",
  redo: "m15 14 5-5-5-5M20 9H10a5.5 5.5 0 0 0 0 11h3",
  bullets: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  numbers: "M10 6h10M10 12h10M10 18h10M3.5 4.5 5 4v5M3.5 15.5c0-1.5 2.5-1.5 2.5 0 0 1.2-2.5 2-2.5 3.5H6",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  download: "M12 4v12M7 11l5 5 5-5M4 16v4h16v-4",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  plus: "M12 5v14M5 12h14",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2.2.8 3.5 2.7 3.5 5.5",
  link: "M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3",
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function DocumentIcon() {
  return (
    <svg className="document-icon" viewBox="0 0 24 30" aria-hidden="true">
      <path d="M3 0h13l8 8v19a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3Z" fill="#2f6fde" />
      <path d="m16 0 8 8h-6a2 2 0 0 1-2-2V0Z" fill="#a9c7fa" />
      <path d="M6 14h12M6 18.5h12M6 23h8" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

const AVATAR_COLORS = ["#7b4bb3", "#b3541e", "#1e7a53", "#a83262"];

export function Avatar({ user }: { user: User }) {
  return (
    <span
      className="avatar"
      title={`${user.name} (${user.email})`}
      style={{ background: AVATAR_COLORS[user.id % AVATAR_COLORS.length] }}
    >
      {user.name[0]}
    </span>
  );
}

export function Message({ text, showHomeLink }: { text: string; showHomeLink?: boolean }) {
  return (
    <main className="message">
      <p>{text}</p>
      {showHomeLink && <Link to="/">Back to documents</Link>}
    </main>
  );
}

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** The browser's own <dialog> handles focus, Escape and blocking the page. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault(); // React removes the dialog, not the browser
        onClose();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
