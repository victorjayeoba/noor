// M0 stub. Everything here is replaced by Auth.js in M1 — docs/trd.md §11.
// The whole point of this file is that the swap touches nothing else.

export type Session = { email: string; name?: string };

const KEY = "noor.session";

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    // private mode, cleared storage, blocked site data
    return null;
  }
}

function setSession(session: Session) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // non-fatal in M0; the real session is a cookie
  }
}

export function signOut() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {}
}

export type AuthError = { field: "email" | "password" | "form"; message: string };

// Validation runs here rather than in the component so the real implementation
// inherits it — and so the rules live in one place when the server needs them too.
export function validate(
  email: string,
  password: string
): AuthError | null {
  if (!email.trim()) return { field: "email", message: "Enter your email." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
    return { field: "email", message: "That doesn't look like an email." };
  if (password.length < 8)
    return { field: "password", message: "8 characters, minimum." };
  return null;
}

export async function signUp(
  email: string,
  password: string
): Promise<AuthError | null> {
  const invalid = validate(email, password);
  if (invalid) return invalid;
  await new Promise((r) => setTimeout(r, 450)); // stand-in for the round trip
  setSession({ email: email.trim().toLowerCase() });
  return null;
}

export async function signIn(
  email: string,
  password: string
): Promise<AuthError | null> {
  const invalid = validate(email, password);
  if (invalid) return invalid;
  await new Promise((r) => setTimeout(r, 450));
  setSession({ email: email.trim().toLowerCase() });
  return null;
}

export async function signInWithGoogle(): Promise<AuthError | null> {
  await new Promise((r) => setTimeout(r, 450));
  setSession({ email: "victor@example.com" });
  return null;
}
