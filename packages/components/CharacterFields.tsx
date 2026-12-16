import { useState, type FormEvent } from "react";
import type { Seat, Site } from "../types";
import { brand, type Screen } from "./portal";
import { database, value } from "../services";
import { message } from "../utils";

export function CharacterFields({ site, seats }: { site: Site; seats: Seat[] }) {
  const alias = site === "agency" ? "요원명" : "동물 가면";
  return (
    <>
      <div className="field">
        <label htmlFor="photo">증명사진 (선택)</label>
        <input type="file" id="photo" name="photo" accept="image/png,image/webp,image/jpeg" />
      </div>
      <div className="field">
        <label htmlFor="name">이름</label>
        <input id="name" name="name" placeholder="이름 입력" required />
      </div>
      <div className="field">
        <label htmlFor="alias">{alias}{site === "agency" && " (선택)"}</label>
        <input id="alias" name="alias" placeholder={alias + " 입력"} required={site === "company"} />
      </div>
      <div className="field">
        <label htmlFor="slot">소속 및 직급</label>
        <select id="slot" name="slot" required defaultValue="">
          <option value="" disabled>
            {seats.length ? "소속 및 직급 선택" : "현재 공석이 없습니다."}
          </option>
          {seats.map((s) => (
            <option key={s.id} value={s.id}>
              {s.team} · {s.rank_name} (잔여 {s.remaining}명)
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

export async function uploadPortrait(id: string, file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return;
  try {
    await value(database().storage.from("portraits").upload(id, file));
  } catch (e) {
    window.alert("캐릭터 등록은 완료됐지만 인장 업로드에 실패했습니다. " + message(e));
  }
}

export function StaffCharacter({ screen }: { screen: Screen }) {
  const { account, data, faction, go, reload } = screen;
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const slots = data.seats
    .map((s) => ({ ...s, remaining: s.capacity - data.people.filter((p) => p.slot === s.id).length }))
    .filter((s) => s.remaining > 0);
  if (!account.staff || account.site || data.profile)
    return (
      <section className="card">
        <p>{account.site ? "이미 소속이 등록된 계정입니다." : "등록 권한이 없습니다."}</p>
        <button className="btn secondary" onClick={() => go("프로필")}>
          돌아가기
        </button>
      </section>
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const values = new FormData(e.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const alias = String(values.get("alias") ?? "").trim();
    const slot = slots.find((s) => s.id === values.get("slot"));
    if (!name || !slot) return fail("이름, 소속 및 직급을 확인하세요.");
    if (faction === "company" && !alias) return fail("동물 가면을 입력하세요.");
    if (
      !window.confirm(
        brand[faction] +
          " · " +
          slot.team +
          " " +
          slot.rank_name +
          "에 " +
          name +
          " 캐릭터를 등록할까요?\n계정당 한 명만 등록할 수 있고 실제 정원에 포함됩니다.",
      )
    )
      return;
    lock(true);
    fail("");
    try {
      await value(
        database().rpc("register_staff_character", { p_site: faction, p_slot: slot.id, p_name: name, p_alias: alias }),
      );
      await uploadPortrait(account.id, values.get("photo"));
      reload();
      go("프로필");
    } catch (e) {
      fail(message(e));
      lock(false);
    }
  }
  return (
    <>
      <div className="compact-pagehead">
        <h1>
          <button className="title-back" onClick={() => go("프로필")}>
            ‹ 캐릭터 등록
          </button>
        </h1>
      </div>
      <div className="auth-v20">
        <section className="card loginpanel">
          <div className="auth-heading">
            <h2>{brand[faction]}</h2>
            <p>현재 계정으로 한 진영에 한 명만 등록할 수 있습니다. 실제 정원에 포함되며 운영 권한은 유지됩니다.</p>
          </div>
          <form onSubmit={submit}>
            <CharacterFields site={faction} seats={slots} />
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn secondary full" type="button" disabled={busy} onClick={reload}>
              공석 새로고침
            </button>
            <button className="btn full auth-primary" disabled={busy || !slots.length}>
              {busy ? "등록 중…" : "캐릭터 등록"}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
