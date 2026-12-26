import { useCallback, useEffect, useRef, useState } from "react";
import { readPush, setPush } from "../services/push";
import { message } from "../utils";
import type { Faction } from "./portal";

export function PushToggle({ site }: { site: Faction }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, report] = useState("");
  const pending = useRef(false);

  const sync = useCallback(async (next?: boolean) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    report("");
    try {
      setEnabled(await (next === undefined ? readPush(site) : setPush(site, next)));
    } catch (e) {
      if (next !== undefined) {
        const actual = await readPush(site).catch(() => undefined);
        if (actual !== undefined) setEnabled(actual);
      }
      report(e instanceof DOMException ? "브라우저의 알림 권한과 연결 상태를 확인해 주세요." : message(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [site]);

  useEffect(() => {
    const refresh = () => void sync();
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [sync]);

  return (
    <section className="settings-row">
      <div className="settings-label">
        <h2>푸시 알림</h2>
        {error && <p className="sub" role="status">{error}</p>}
      </div>
      <button type="button" className="push-toggle" role="switch" aria-label="푸시 알림" aria-checked={enabled}
        aria-busy={busy} disabled={busy} onClick={() => void sync(!enabled)}>
        {enabled ? "ON" : "OFF"}
        <span aria-hidden="true" />
      </button>
    </section>
  );
}
