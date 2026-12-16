import { useEffect, useRef, useState } from "react";
import { database } from "../services";
import { message } from "../utils";

export function usePortraits(ids: string[]) {
  const paths = ids.join(",");
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, report] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    if (!paths) return;
    let active = true;
    let loading = false;
    async function load() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const { data, error } = await database().storage.from("portraits").createSignedUrls(paths.split(","), 900);
        if (error) throw error;
        const next: Record<string, string> = {};
        for (const row of data ?? []) {
          if (row.path && row.signedUrl) next[row.path] = row.signedUrl;
        }
        if (active) {
          setUrls(next);
          report("");
        }
      } catch (e) {
        if (active) report(message(e));
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = window.setInterval(load, 60000);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [paths, revision]);
  return { urls, error, reload: () => refresh((n) => n + 1) };
}

export function PortraitActions({ id, photos }: { id: string; photos: ReturnType<typeof usePortraits> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const present = Boolean(photos.urls[id]);
  async function save(file: File | null) {
    if (busy || (!file && !window.confirm("등록된 캐릭터 이미지를 제거하시겠습니까?"))) return;
    lock(true);
    report("");
    try {
      const store = database().storage.from("portraits");
      if (file) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size)
          throw new Error("JPG, PNG, WebP 이미지를 선택하세요.");
        const { error } = await store.upload(id, file, { upsert: present, cacheControl: "0" });
        if (error) throw error;
      } else {
        const { data, error } = await store.remove([id]);
        if (error) throw error;
        if (!data.length) throw new Error("사진을 제거하지 못했습니다.");
      }
      photos.reload();
    } catch (e) {
      report(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <div className="filefield portrait-actions">
        <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void save(file);
        }} />
        <button type="button" className="btn secondary" disabled={busy} onClick={() => input.current?.click()}>
          {present ? "변경" : "등록"}
        </button>
        <button type="button" className="btn secondary" disabled={busy || !present} onClick={() => void save(null)}>
          제거
        </button>
      </div>
      {(error || photos.error) && <p role="alert">{error || photos.error}</p>}
    </>
  );
}
