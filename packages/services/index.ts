import type { Site } from "../types";
import { database } from "./supabase";
export { client, database, configurationError } from "./supabase";

export async function value<T>(request: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const response = await request;
  if (response.error) throw Error(response.error.message);
  return response.data;
}
export function loginAddress(site: Site, id: string) {
  const encoded = Array.from(new TextEncoder().encode(id.trim()), (b) => b.toString(16).padStart(2, "0")).join("");
  return site + "." + encoded + "@ohasu.invalid";
}
export async function subscribe(app: Site) {
  const applicationServerKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!applicationServerKey || !navigator.serviceWorker?.controller)
    throw Error("알림 설정 또는 서비스 워커를 확인하세요.");
  const manager = (await navigator.serviceWorker.ready).pushManager;
  const subscription =
    (await manager.getSubscription()) ?? (await manager.subscribe({ userVisibleOnly: true, applicationServerKey }));
  await value(database().from("push_devices").upsert({ app, subscription: subscription.toJSON() }));
}

export async function signIn(site: Site, id: string, password: string) {
  const auth = database().auth;
  // 기존 사이트별 Auth 주소를 유지하고, 해당 사이트에 가입한 계정을 우선한다.
  const origins = new Set<Site>([site, "admin", "company", "agency"]);
  for (const origin of origins) {
    const { error } = await auth.signInWithPassword({ email: loginAddress(origin, id), password });
    if (!error) return;
    if (error.code !== "invalid_credentials") throw error;
  }
  throw new Error("아이디 또는 비밀번호를 확인하세요.");
}
