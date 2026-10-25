// Every call to the API goes through here.
//
// credentials: 'include' is NOT optional. Without it the cookie is never sent
// and every call is a 401 with no useful error. docs/infrastructure.md §3.2

export const API = process.env.NEXT_PUBLIC_API_URL!;

export class SignedOut extends Error {}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...init?.headers },
  });
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `${init?.method ?? "GET"} ${path} → ${res.status}`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

/** ItemDTO.thumbnail is an API path. This makes it an <img src>. */
export const thumbSrc = (path: string | null) => (path ? `${API}${path}` : null);
