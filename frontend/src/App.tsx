import { useEffect, useState } from "react";
import { Route, Routes } from "react-router";
import { api, ApiError, errorMessage, type User } from "./api";
import { DocumentsPage } from "./DocumentsPage";
import { EditorPage } from "./EditorPage";
import { LoginPage } from "./LoginPage";
import { Message } from "./ui";

export function App() {
  // undefined: still checking the session; null: logged out.
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) setUser(null);
        else setError(errorMessage(err));
      });
  }, []);

  if (error) return <Message text={error} />;
  if (user === undefined) return <Message text="Loading…" />;
  // The URL is left alone, so a document link still opens after logging in.
  if (user === null) return <LoginPage onLogin={setUser} />;

  const signedOut = () => setUser(null);
  return (
    <Routes>
      <Route path="/" element={<DocumentsPage user={user} onSignedOut={signedOut} />} />
      <Route path="/documents/:id" element={<EditorPage user={user} onSignedOut={signedOut} />} />
      <Route path="*" element={<Message text="Page not found." showHomeLink />} />
    </Routes>
  );
}
