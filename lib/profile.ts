// M0 stub for the onboarding columns on `users` — docs/prd.md §10.
// Stored structured, not melted into a paragraph, because prioritisation has to
// query them: purpose decides what Home leads with, focus ranks new items.

export type Profile = {
  name: string;
  purpose: string;
  focusAreas: string;
  firstItem?: { title: string; dueAt: string | null; destination: string };
};

const KEY = "noor.profile";

export function getProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch {
    return null;
  }
}

export function saveProfile(p: Profile) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // non-fatal in M0
  }
}
