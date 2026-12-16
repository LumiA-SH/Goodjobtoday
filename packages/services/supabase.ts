import { createClient } from "@supabase/supabase-js";

function initialize() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) {
    const missing = !url ? "VITE_SUPABASE_URL" : "VITE_SUPABASE_PUBLISHABLE_KEY";
    return { client: null, configurationError: `사이트의 .env.local에 ${missing}을 설정한 뒤 다시 실행하세요.` };
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) {
    return { client: null, configurationError: "Supabase 프로젝트 URL을 확인하세요." };
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    return { client: null, configurationError: "Supabase 공개키(sb_publishable_)를 사용하세요." };
  }
  const base = import.meta.env.BASE_URL;
  const auth = base === "/" ? {} : { storageKey: "ohasu:" + new URL(url).hostname + ":" + base };
  return { client: createClient(url, key, { auth }), configurationError: null };
}

export const { client, configurationError } = initialize();

export function database() {
  if (!client) throw new Error(configurationError ?? "Supabase 연결 설정을 확인하세요.");
  return client;
}
