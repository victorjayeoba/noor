import { api } from "./api";

/** iOS: only works once the PWA is on the home screen (16.4+). Call from a tap, never on load. */
export async function enablePush(): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  const reg = await navigator.serviceWorker.register("/sw.js");
  if ((await Notification.requestPermission()) !== "granted") return false;
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  });
  await api("/me/push", { method: "POST", body: JSON.stringify(sub) });
  return true;
}

/** Is this device subscribed? For the Settings toggle. */
export async function pushEnabled(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  return !!(await reg?.pushManager.getSubscription());
}

// ponytail: unsubscribes this device only; the server prunes the dead endpoint
// when its next push 410s. Add DELETE /me/push if "off" must be instant everywhere.
export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker?.getRegistration("/sw.js");
  await (await reg?.pushManager.getSubscription())?.unsubscribe();
}
