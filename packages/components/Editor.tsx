import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Faction, Screen } from "./portal";
import { value, database } from "../services";
import { message } from "../utils";

const kinds: Record<string, string> = {
  공지사항: "notice",
  일정: "calendar",
  "홈 화면 팁": "tip",
  상품: "product",
  괴담: "task",
  "공동 괴담": "joint",
};
export function save(site: Faction, kind: string, data: object, id?: string) {
  return value(database().rpc("portal_save", { p_site: site, p_kind: kind, p_data: data, p_id: id ?? null }));
}
export function Editor({ screen, detail, close }: { screen: Screen; detail: string; close: () => void }) {
  const { data, page, account, faction } = screen;
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [count, change] = useState(1);
  const [option, pick] = useState(0);
  const activeTab = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (count > 1) activeTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [count, option]);

  const kind = kinds[page];
  const row = [...data.notices, ...data.calendar].find((r) => r.id === detail);
  const notice = kind === "notice",
    calendar = kind === "calendar",
    product = kind === "product",
    tip = kind === "tip",
    task = kind === "task" || kind === "joint";
  const title = notice
    ? row
      ? "공지 상세 및 수정"
      : "공지 작성"
    : calendar
      ? row
        ? "일정 상세 및 수정"
        : "새 일정 등록"
      : product
        ? "신규 상품 등록"
        : tip
          ? "홈 화면 팁 등록"
          : "업무 등록";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    lock(true);
    fail("");
    try {
      const options = product
        ? Array.from({ length: count }, (_, i) => ({
            name: f.get("name" + i),
            body: f.get("body" + i),
            price: f.get("price" + i),
            sale: f.has("sale" + i),
          }))
        : undefined;
      await save(faction, kind, { ...Object.fromEntries(f), options }, row?.id);
      screen.reload();
      close();
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  const field = (key: string, label: string, type = "text", initial = "", required = true) => (
    <div className="field">
      <label htmlFor={key}>{label}</label>
      <input
        id={key}
        name={key}
        type={type}
        min={type === "number" ? 0 : undefined}
        maxLength={type === "text" ? 100 : undefined}
        defaultValue={initial}
        required={required}
      />
    </div>
  );
  const area = (id: string, label: string) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} name={id} defaultValue={row?.body} rows={5} required={tip || notice} />
    </div>
  );
  const actionClass = task ? "actions editor-actions task-save-actions" : tip ? "actions" : "actions editor-actions";
  const actions = (
    <>
      {error && <p role="alert">{error}</p>}
      <div className={actionClass}>
        <button type="button" className={product || tip ? "btn" : "btn pcExtra"} onClick={close}>
          취소
        </button>
        <button className="btn primary" disabled={busy}>
          {kind === "task" ? (
            <>
              <span className="pcExtra">괴담 등록</span>
              <span className="mobileText">등록</span>
            </>
          ) : notice && !row ? "게시" : product || task ? "등록" : "저장"}
        </button>
      </div>
      {notice && <p className="statusnote">게시한 공지는 홈의 최근 공지와 공지 목록에 반영됩니다.</p>}
    </>
  );
  return (
    <form className={product ? "shop-edit" : ""} onSubmit={submit}>
      <section className="panel">
        <div className="panelhead">
          <h2>{title}</h2>
        </div>
        {calendar && field("date", "일자", "date", row?.date ?? new Date().toLocaleDateString("sv-SE"))}
        {task && field("code", "식별 코드")}
        {!tip && field("title", product ? "상품명" : task ? "괴담명" : "제목", "text", row?.title)}
        {notice && (
          <div className="field">
            <label>분류</label>
            <select name="category" defaultValue={row?.category ?? "안내"}>
              {["중요", "업무", "안내"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        )}
        {product ? (
          <div className="field">
            <label>유형</label>
            <select name="category">
              <option value="consumable">소모품</option>
              <option value="equipment">장비</option>
              <option value="misc">기타</option>
            </select>
          </div>
        ) : (
          area("body", notice ? "본문" : tip ? "팁 문구" : "안내 내용")
        )}
        {notice && !row && (
          <div className="field">
            <label>등록자</label>
            <input readOnly value={account.display_name} />
          </div>
        )}
        {task && (
          <>
            <div className="field">
              <label>모집 인원</label>
              {kind === "joint" ? (
                <input name="capacity" type="number" min="1" required />
              ) : (
                <select name="capacity">
                  <option value="1">1인 탐사</option>
                  <option value="4">4인 탐사</option>
                </select>
              )}
            </div>
            <div className="field">
              <label>괴담 등급</label>
              <select name="grade">
                <option value="">미정</option>
                {data.grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            {field("reward", "완료 보상 포인트", "number", "", false)}
            <p className="sub">보상 예정값입니다. 자동 지급하지 않습니다.</p>
            {field("link", "탐사 링크 (선택)", "url", "", false)}
            <p className="sub">비공개로 등록됩니다.</p>
          </>
        )}
        {!product && actions}
      </section>
      {product && (
        <section className="panel">
          <div className="panelhead">
            <h2>옵션</h2>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                pick(count);
                change(count + 1);
              }}
            >
              + 옵션 추가
            </button>
          </div>
          <div className="shop-option-tabs" role="group" aria-label="상품 옵션">
            {Array.from({ length: count }, (_, i) => (
              <button type="button" key={i} className={i === option ? "shop-option-tab selected" : "shop-option-tab"}
                ref={i === option ? activeTab : null} aria-pressed={i === option} onClick={() => pick(i)}>
                {count === 1 ? "기본 상품" : "옵션 " + (i + 1)}
              </button>
            ))}
          </div>
          {Array.from({ length: count }, (_, i) => (
            <div key={i} hidden={option !== i} onInvalid={() => pick(i)}>
              {field("name" + i, "옵션명", "text", "", false)}
              {field("price" + i, "가격", "number", "0")}
              {area("body" + i, "설명")}
              <label className="ops-check">
                <input type="checkbox" name={"sale" + i} />
                판매 활성화
              </label>
            </div>
          ))}
        </section>
      )}
      {product && actions}
    </form>
  );
}
