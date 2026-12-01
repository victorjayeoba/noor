import { api } from "./api";
import { disablePush } from "./push";
import type { Me } from "@shared/types";

export const me = () => api<Me>("/me");
export const updateMe = (patch: Partial<Pick<Me, "name" | "timezone" | "interests">> & { onboarded?: true }) =>
  api("/me", { method: "PATCH", body: JSON.stringify(patch) });
/** Shown once. Calling it again rotates — the old Shortcut stops working. */
export const rotateCaptureToken = () => api<{ token: string }>("/me/capture-token", { method: "POST" });
export const deleteAccount = () => api("/me", { method: "DELETE" });

export const signUp = (email: string, password: string, name?: string) =>
  api("/auth/signup", { method: "POST", body: JSON.stringify({ email, password, name, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
export const signIn = (email: string, password: string) =>
  api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
// Push first: a signed-out device must stop showing this account's deadlines.
export const signOut = async () => {
  await disablePush().catch(() => {});
  return api("/auth/logout", { method: "POST" });
};
export const forgot = (email: string) => api("/auth/forgot", { method: "POST", body: JSON.stringify({ email }) });
export const reset = (token: string, password: string) =>
  api("/auth/reset", { method: "POST", body: JSON.stringify({ token, password }) });

export type AuthError = { field: "email" | "password" | "form"; message: string };

// Mirrors the server's `Creds`: an email, and a password of 8–200 characters.
export function validate(email: string, password: string): AuthError | null {
  if (!email.trim()) return { field: "email", message: "Enter your email." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()))
    return { field: "email", message: "That doesn't look like an email." };
  if (password.length < 8) return { field: "password", message: "8 characters, minimum." };
  if (password.length > 200) return { field: "password", message: "200 characters, maximum." };
  return null;
}
