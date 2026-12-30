export interface User {
  id: number;
  name: string;
  email: string;
}

export type ShareRole = "editor" | "viewer";

export interface Collaborator extends User {
  role: ShareRole;
}

export interface DocumentSummary {
  id: number;
  title: string;
  version: number;
  updated_at: string;
  owner: User;
  role: "owner" | ShareRole;
}

export interface DocumentFull extends DocumentSummary {
  content: string;
}

export interface DocumentChanges {
  title?: string;
  content?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number, // 0 means the server could not be reached
  ) {
    super(message);
  }
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      // For a form, the browser sets the content type itself.
      headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    // Our own errors are strings; FastAPI validation errors are lists.
    const message =
      typeof data?.detail === "string" ? data.detail : "The server rejected this request.";
    throw new ApiError(message, response.status);
  }
  return response;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const api = {
  me: () => request<User>("GET", "/me"),
  users: () => request<User[]>("GET", "/users"),
  login: (email: string) => request<User>("POST", "/login", { email }),
  logout: () => request<void>("POST", "/logout"),
  listDocuments: () => request<DocumentSummary[]>("GET", "/documents"),
  createDocument: () => request<DocumentFull>("POST", "/documents", {}),
  importDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<DocumentFull>("POST", "/documents/import", form);
  },
  getDocument: (id: string) => request<DocumentFull>("GET", `/documents/${encodeURIComponent(id)}`),
  updateDocument: (id: number, version: number, changes: DocumentChanges) =>
    request<DocumentFull>("PATCH", `/documents/${id}`, { version, ...changes }),
  deleteDocument: (id: number) => request<void>("DELETE", `/documents/${id}`),
  listShares: (id: number) => request<Collaborator[]>("GET", `/documents/${id}/shares`),
  exportMarkdown: async (id: number) => (await send("GET", `/documents/${id}/markdown`)).blob(),
  share: (id: number, email: string, role: ShareRole) =>
    request<Collaborator>("POST", `/documents/${id}/shares`, { email, role }),
  changeRole: (id: number, userId: number, role: ShareRole) =>
    request<Collaborator>("PATCH", `/documents/${id}/shares/${userId}`, { role }),
  unshare: (id: number, userId: number) =>
    request<void>("DELETE", `/documents/${id}/shares/${userId}`),
};

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}
