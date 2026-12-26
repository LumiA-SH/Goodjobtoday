import type { Site } from "../types";
import { database } from "./supabase";

type RunnerSite = Exclude<Site, "admin">;

function supported() {
  return "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
}

async function getManager(register = false) {
  const scope = new URL(import.meta.env.BASE_URL, location.origin).href;
  let worker = await navigator.serviceWorker.getRegistration(scope);
  if (register && worker?.scope !== scope) {
    worker = await navigator.serviceWorker.register(scope + "sw.js", { scope });
  }
  if (worker?.scope !== scope) return;
  if (!worker.active && register) {
    const ready = await navigator.serviceWorker.ready;
    if (ready.scope !== scope) throw Error("현재 사이트의 알림 설정을 확인할 수 없습니다.");
    return ready.pushManager;
  }
  return worker.pushManager;
}

async function syncSubscription(site: RunnerSite, subscription: PushSubscription, enabled?: boolean) {
  const keys = enabled ? subscription.toJSON().keys : undefined;
  const { data, error } = await database().rpc("runner_push", {
    p_site: site,
    p_endpoint: subscription.endpoint,
    p_enabled: enabled ?? null,
    p_p256dh: keys?.p256dh ?? null,
    p_auth_secret: keys?.auth ?? null,
  });
  if (error || typeof data !== "boolean") {
    throw Error(error?.code === "P0001" ? error.message : "알림 설정을 동기화하지 못했습니다. 다시 시도해 주세요.");
  }
  return data;
}

export async function readPush(site: RunnerSite) {
  if (!supported() || Notification.permission !== "granted") return false;
  const manager = await getManager();
  const subscription = await manager?.getSubscription();
  return subscription ? syncSubscription(site, subscription) : false;
}

export async function setPush(site: RunnerSite, enabled: boolean) {
  if (!supported()) throw Error("이 브라우저에서는 푸시 알림을 지원하지 않습니다.");
  if (!enabled) {
    const manager = await getManager();
    const current = await manager?.getSubscription();
    if (!current) return false;
    await syncSubscription(site, current, false);
    await current.unsubscribe();
    return false;
  }

  const applicationServerKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
  if (!applicationServerKey) throw Error("푸시 알림 설정이 아직 완료되지 않았습니다.");
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission !== "granted") throw Error("브라우저 설정에서 이 사이트의 알림을 허용해 주세요.");

  const manager = await getManager(true);
  if (!manager) throw Error("푸시 알림을 준비하지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  const current = await manager.getSubscription();
  const subscription = current ?? await manager.subscribe({ userVisibleOnly: true, applicationServerKey });
  try {
    return await syncSubscription(site, subscription, true);
  } catch (error) {
    if (!current) await subscription.unsubscribe();
    throw error;
  }
}
