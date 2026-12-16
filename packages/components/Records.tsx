import { useState, useEffect, useRef } from "react";
import { Icon } from "./Icon";
import type { Screen } from "./portal";
import { database, value } from "../services";
import { message } from "../utils";

type RecordsData = {
  history: { id: string; title: string; code: string; date: string }[];
  inventory: { id: string; title: string; name: string; quantity: number; body: string }[];
  messages: {
    id: string;
    room: string;
    name: string;
    body: string;
    sender: string;
    date: string;
    kind: string;
    peer: string | null;
  }[];
};
export function Records({ screen }: { screen: Screen }) {
  const { page, go, data, account } = screen;
  const [records, set] = useState<RecordsData>();
  const [revision, refresh] = useState(0);
  const [error, fail] = useState("");
  const [contacts, choose] = useState(false);
  const [selected, select] = useState("");
  const [busy, lock] = useState(false);
  const [text, write] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const result: RecordsData = await value(database().rpc("runner_records"));
        if (active) set(result);
      } catch (e) {
        if (active) fail(message(e));
      }
    };
    void load();
    const timer = page === "DM" ? window.setInterval(load, 12000) : undefined;
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [page, revision]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [selected, records?.messages[0]?.id]);
  const alert = error && <p role="alert">{error}</p>;
  if (!records) return alert || <p className="empty">불러오는 중…</p>;
  const { history, inventory, messages } = records;
  if (page === "탐사 이력")
    return (
      <div className="history-full-page">
        <div className="points-head">
          <button className="points-back" onClick={() => go("프로필")} aria-label="프로필로 돌아가기">
            <Icon name="left" />
          </button>
          <h1>전체 조사 이력</h1>
        </div>
        <section className="card">
          <div className="sectionhead">
            <h2>괴담 조사 이력</h2>
            <span className="history-total">총 {history.length}건</span>
          </div>
          {history.length ? (
            history.map((h) => (
              <div className="listrow history-row" key={h.id}>
                <Icon name="check" small />
                <div className="grow">
                  <div className="title">{h.title}</div>
                  <div className="sub">{h.code} · 조사 완료</div>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">
              <Icon name="tasks" />
              <b>조사 이력이 없습니다.</b>
            </div>
          )}
        </section>
      </div>
    );
  if (page === "보유 물품")
    return inventory.length ? (
      <div className="itemgrid">
        {inventory.map((i) => (
          <article className="card product product-v4 product-v5 product-v6" key={i.id}>
            <div className="product-art">
              <Icon name="box" />
            </div>
            <div className="productbody">
              <h3>
                {i.title} {i.name}
              </h3>
              <p className="sub">{i.body}</p>
              <div className="product-footer">
                <span className="stock-count mono">소지 {i.quantity}개</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    ) : (
      <div className="empty">
        <Icon name="box" />
        <b>보유한 물품이 없습니다.</b>
        <p className="sub">상점에서 물품을 구매할 수 있습니다.</p>
      </div>
    );
  const person = data.people.find((p) => p.id === selected);
  const room = messages.find((m) => (m.peer ?? m.room) === selected);
  const title = person?.name ?? room?.name ?? "시스템";
  const threads = messages.filter((m, i) => messages.findIndex((x) => x.room === m.room) === i);
  const rows = contacts
    ? data.people
        .filter((p) => p.id !== account.id)
        .map((p) => ({ key: p.id, name: p.name, meta: data.seats.find((s) => s.id === p.slot)?.team }))
    : threads.map((m) => ({
        key: m.peer ?? m.room,
        name: data.people.find((p) => p.id === m.peer)?.name ?? m.name ?? "시스템",
        meta: m.body,
      }));
  function open(id: string) {
    select(id);
    write("");
    choose(false);
    fail("");
  }
  return (
    <>
      <div className={"compact-pagehead dm-pagehead " + (selected ? "dm-in-thread" : "")}>
        <h1>
          {selected ? (
            <button className="title-back dm-title-back" onClick={() => open("")}>
              <Icon name="left" />
              {title}
            </button>
          ) : (
            "DM"
          )}
        </h1>
        <div className="dm-toolbar" hidden={!!selected}>
          {data.dm && (
            <>
              <button className="btn secondary small" onClick={() => choose(!contacts)}>
                {contacts ? "닫기" : "+ DM"}
              </button>
              {!contacts && (
                <button className="btn secondary small" disabled>
                  + 단체방
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {alert}
      <div className="dm-shell">
        <section className={"card dm-list " + (selected ? "dm-hidden-mobile" : "")}>
          <div className="dm-listhead">
            <h2 className="grow">{contacts ? "대상 선택" : "다이렉트 메시지"}</h2>
            <span className="tiny">
              {rows.length}
              {contacts ? "명" : "개"}
            </span>
          </div>
          {rows.map((r) => (
            <div className={"dm-row dm-row-v5 dm-row-v14 " + (selected === r.key ? "active" : "")} key={r.key}>
              <button className="dm-list-avatar avatar-btn" onClick={() => open(r.key)}>
                <span className="avatar sm">{r.name.slice(-2)}</span>
              </button>
              <button className="dm-row-content" onClick={() => open(r.key)}>
                <span className="grow">
                  <span className="dm-identity">
                    <span className="dm-name">{r.name}</span>
                    <span className="dm-roster-meta">{r.meta}</span>
                  </span>
                </span>
              </button>
            </div>
          ))}
          {!rows.length && (
            <div className="empty">
              <Icon name="dm" />
              <b>{contacts ? "대상이 없습니다." : "대화가 없습니다."}</b>
            </div>
          )}
        </section>
        {selected ? (
          <section className="card dm-panel">
            <div className="dm-threadhead">
              <h2>{title}</h2>
            </div>
            <div className="dm-scroll" id="dm-scroll">
              {messages
                .filter((m) => (m.peer ?? m.room) === selected)
                .reverse()
                .map((m) => (
                  <div key={m.id} className="dm-msg">
                    <span className="avatar sm">{m.sender?.slice(-2) ?? "DM"}</span>
                    <div className="msg-main">
                      <div className="msg-meta">
                        <b>{m.sender ?? "시스템"}</b>
                        <span className="tiny">{new Date(m.date).toLocaleString()}</span>
                      </div>
                      <p className="message-body">{m.body}</p>
                    </div>
                  </div>
                ))}
              <div ref={bottom} />
            </div>
            {person && (
              <form
                className="dm-composer"
                id="dmform"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!text.trim() || busy) return;
                  lock(true);
                  fail("");
                  try {
                    await value(
                      database().rpc("send_direct", {
                        p_peer: person.id,
                        p_body: text,
                        p_request: crypto.randomUUID(),
                      }),
                    );
                    write("");
                    refresh((n) => n + 1);
                  } catch (e) {
                    fail(message(e));
                  } finally {
                    lock(false);
                  }
                }}
              >
                <div className="dm-inputbox">
                  <textarea
                    id="dmtext"
                    rows={1}
                    value={text}
                    onChange={(e) => write(e.target.value)}
                    disabled={busy || !data.dm}
                    placeholder={data.dm ? "메시지 입력" : "통신 중단"}
                  />
                  <button className="dm-send" disabled={busy || !text.trim() || !data.dm} aria-label="전송">
                    <Icon name="send" />
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : (
          <section className="card dm-panel dm-thread-placeholder dm-empty">
            <div className="empty">
              <Icon name="dm" />
              <b>대화를 선택하세요.</b>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
