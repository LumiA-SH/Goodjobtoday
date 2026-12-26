import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useLayout, useListSelection } from "../hooks";
import { Inventory, Shop } from "./Catalog";
import { DirectoryDialog } from "./DirectoryDialog";
import { usePortraits } from "./Portrait";
import { Icon } from "./Icon";
import type { Screen } from "./portal";
import { database, value } from "../services";
import { message } from "../utils";

export type RecordsData = {
  history: { id: string; title: string; code: string; date: string }[];
  inventory: { id: string; title: string; name: string; quantity: number; body: string }[];
  messages: {
    id: string;
    room: string;
    name: string | null;
    body: string;
    sender: string | null;
    date: string;
    kind: string;
    peer: string | null;
  }[];
};

type Message = RecordsData["messages"][number];

export function useRecords({ page, data, account, faction }: Screen) {
  const owner = data.profile ? account.id + "/" + faction : "";
  const [result, set] = useState<{ owner: string; records: RecordsData }>();
  const [revision, refresh] = useState(0);
  const [error, fail] = useState("");
  useEffect(() => {
    if (!owner) return;
    let active = true;
    let loading = false;
    const load = async () => {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const records: RecordsData = await value(database().rpc("runner_records"));
        if (active) {
          set({ owner, records });
          fail("");
        }
      } catch (e) {
        if (active) fail(message(e));
      } finally {
        loading = false;
      }
    };
    void load();
    const timer = page === "DM" || page === "홈" ? window.setInterval(load, 12000) : undefined;
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [owner, page, revision]);
  return { records: result?.owner === owner ? result.records : undefined, error, reload: () => refresh((n) => n + 1) };
}

export function Records({ screen }: { screen: Screen }) {
  const { page, go } = screen;
  const { records, error, reload } = useRecords(screen);
  if (page === "상품") return <Shop screen={screen} items={records?.inventory} />;
  if (!records) return error ? <p role="alert">{error}</p> : <p className="empty">불러오는 중…</p>;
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
  if (page === "보유 물품") return <Inventory screen={screen} items={inventory} />;
  return <DirectMessages screen={screen} messages={messages} error={error} reload={reload} />;
}

const time = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
const day = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric" });

function roomKey(m: Message) {
  return m.peer ?? m.room;
}

function useRooms(screen: Screen, messages: Message[], contacts = false, selected = "") {
  const { data, faction, account } = screen;
  const [peer, inspect] = useState("");
  const people = new Map(data.people.map((p) => [p.id, p]));
  const seats = new Map(data.seats.map((s) => [s.id, s]));
  const latest = new Map<string, Message>();
  for (const m of messages) {
    const key = roomKey(m);
    if (!latest.has(key)) latest.set(key, m);
  }
  function room(key: string) {
    const last = latest.get(key);
    const person = people.get(key);
    const rank = person && seats.get(person.slot);
    const name = person?.name ?? last?.name ?? "시스템";
    const meta = rank ? rank.team + " " + rank.rank_name : "";
    return { key, last, person, name, meta };
  }
  const keys = contacts ? [...people.keys()].filter((id) => id !== account.id) : [...latest.keys()];
  if (!contacts && selected && people.has(selected) && !latest.has(selected)) keys.push(selected);
  const rows = (screen.page === "홈" ? keys.slice(0, 2) : keys).map(room);
  const target = selected && (people.has(selected) || latest.has(selected)) ? room(selected) : undefined;
  const ids = rows.flatMap((row) => row.person ? [row.person.id] : []);
  if (target?.person && !ids.includes(target.key)) ids.push(target.key);
  const { urls } = usePortraits(ids);
  const person = people.get(peer);
  const dialog = person && (
    <DirectoryDialog person={person} rank={seats.get(person.slot)} photo={urls[person.id]} agency={faction === "agency"} close={() => inspect("")} />
  );
  return { rows, target, urls, inspect, dialog };
}

type Rooms = ReturnType<typeof useRooms>;

function Avatar({ name, photo }: { name: string; photo?: string }) {
  return (
    <span className="avatar sm" aria-hidden="true">
      {photo ? <img src={photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : name.slice(-2)}
    </span>
  );
}

function RoomList({ rooms, open, contacts = false }: { rooms: Rooms; open: (key: string) => void; contacts?: boolean }) {
  const { rows, target, inspect, urls } = rooms;
  if (!rows.length) {
    return (
      <div className="empty">
        <Icon name="dm" />
        <b>{contacts ? "대상이 없습니다." : "대화가 없습니다."}</b>
      </div>
    );
  }
  return (
    <>
      {rows.map(({ key, name, person, last, meta }) => (
        <div className={"dm-row dm-row-v5 dm-row-v14" + (contacts ? " contact-row" : "") + (target?.key === key ? " active" : "")} key={key}>
          <button type="button" className="dm-list-avatar avatar-btn" onClick={() => person ? inspect(key) : open(key)}
            aria-label={name + (person ? " 정보 보기" : " 대화 열기")}>
            <Avatar name={name} photo={urls[key]} />
          </button>
          <button type="button" className="dm-row-content" onClick={() => open(key)} aria-label={name + " 대화 열기"}>
            <span className="grow">
              <span className="dm-identity">
                <span className="dm-name" title={name}>{name}</span>
                <span className="dm-roster-meta" title={meta}>{meta}</span>
              </span>
              {!contacts && <span className="dm-preview">{last?.body ?? "새 대화 시작"}</span>}
            </span>
            {!contacts && last && (
              <span className="dm-end">
                <time className="dm-time" dateTime={last.date}>{time.format(new Date(last.date))}</time>
              </span>
            )}
          </button>
        </div>
      ))}
    </>
  );
}

export function HomeInbox({ screen }: { screen: Screen }) {
  const { records, error } = useRecords(screen);
  const rooms = useRooms(screen, records?.messages ?? []);
  return (
    <section className="wide inbox card">
      <div className="sectionhead">
        <h2>DM</h2>
        <button type="button" className="linkbtn" onClick={() => screen.go("DM")}>
          더보기 <Icon name="right" small />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!screen.data.profile ? (
        <p className="empty">러너 캐릭터가 필요한 기능입니다.</p>
      ) : !records ? (
        !error && <p className="empty">불러오는 중…</p>
      ) : (
        <RoomList rooms={rooms} open={(key) => screen.go("DM", undefined, key)} />
      )}
      {rooms.dialog}
    </section>
  );
}

function DirectMessages({ screen, messages, error, reload }: {
  screen: Screen;
  messages: Message[];
  error: string;
  reload: () => void;
}) {
  const { split } = useLayout();
  const { data, faction } = screen;
  const [contacts, choose] = useState(false);
  const [selected, select] = useListSelection(split, screen.selection);
  const rooms = useRooms(screen, messages, contacts, selected);
  const { target, rows, inspect, urls } = rooms;
  const inThread = !split && !!target;
  const member = faction === "agency" ? "요원" : "사원";
  function open(key: string) {
    select(key);
    choose(false);
  }
  function toggleContacts() {
    choose(!contacts);
    select("");
  }
  const toolbar = data.dm && (
    <div className="dm-toolbar">
      <button type="button" className="btn secondary small" onClick={toggleContacts}>
        {contacts ? (
          <><Icon name="close" small /> 닫기</>
        ) : (
          <><span className="plus-sign">+</span> {!split && <Icon name="dm" small />} DM</>
        )}
      </button>
      {!contacts && (
        <button type="button" className="btn secondary small" disabled>
          <span className="plus-sign">+</span> {!split && <Icon name="group" small />} 단체방
        </button>
      )}
    </div>
  );
  return (
    <>
      <div className={"compact-pagehead dm-pagehead" + (inThread ? " dm-in-thread" : "")}>
        <h1>
          {inThread ? (
            <button type="button" className="title-back dm-title-back" onClick={() => open("")} aria-label={target.name + " DM 목록으로 이동"}>
              <Icon name="left" />
              <span>{target.name}</span>
            </button>
          ) : "DM"}
        </h1>
        {!split && !inThread && toolbar}
      </div>
      <div className={"dm-demo-control" + (data.dm ? "" : " network-off")}>
        <span><i className="dm-status-dot" />{data.dm ? "통신 정상" : "통신 중단"}</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="dm-shell">
        <section className={"card dm-list" + (inThread ? " dm-hidden-mobile" : "")}>
          <div className="dm-listhead">
            <h2 className="grow">{contacts ? member + " 선택" : "다이렉트 메시지"}</h2>
            <span className="tiny">{rows.length}{contacts ? "명" : "개"}</span>
            {split && toolbar}
          </div>
          <RoomList rooms={rooms} open={open} contacts={contacts} />
        </section>
        {target ? (
          <section className="card dm-panel">
            <div className="dm-threadhead">
              {target.person ? (
                <button type="button" className="dm-peer" onClick={() => inspect(target.key)} aria-label={target.name + " " + member + "정보 보기"}>
                  <Avatar name={target.name} photo={urls[target.key]} />
                  <div className="grow">
                    <h2>{target.name}</h2>
                    <p className="tiny">{target.meta}</p>
                  </div>
                </button>
              ) : <h2>{target.name}</h2>}
            </div>
            <Thread key={"room-" + target.key} messages={messages.filter((m) => roomKey(m) === target.key).reverse()} />
            {target.person && <Composer key={target.person.id} peer={target.person.id} enabled={data.dm} reload={reload} />}
          </section>
        ) : split && rows.length > 0 && (
          <section className="card dm-panel dm-thread-placeholder dm-empty">
            <div className="empty">
              <Icon name="dm" />
              <b>대화를 선택하세요</b>
              <p className="sub">왼쪽에서 대화방을 선택하거나 새 DM을 시작하세요.</p>
            </div>
          </section>
        )}
      </div>
      {rooms.dialog}
    </>
  );
}

function Thread({ messages }: { messages: Message[] }) {
  const scroll = useRef<HTMLDivElement>(null);
  const newest = messages.at(-1)?.id;
  useLayoutEffect(() => {
    const panel = scroll.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [newest]);
  return (
    <div className="dm-scroll" id="dm-scroll" ref={scroll}>
      {!messages.length && (
        <div className="empty">
          <Icon name="dm" />
          <b>새로운 대화</b>
          <p className="sub">메시지를 보내 대화를 시작하세요.</p>
        </div>
      )}
      {messages.map((m, index) => {
        const date = new Date(m.date);
        const showDay = !index || new Date(messages[index - 1].date).toDateString() !== date.toDateString();
        return (
          <Fragment key={m.id}>
            {showDay && <div className="dm-date">{day.format(date)}</div>}
            <div className="dm-msg">
              <Avatar name={m.sender ?? "DM"} />
              <div className="msg-main">
                <div className="msg-meta">
                  <b>{m.sender ?? "시스템"}</b>
                  <time className="tiny" dateTime={m.date}>{time.format(date)}</time>
                </div>
                <p className="msg-body">{m.body}</p>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

function Composer({ peer, enabled, reload }: { peer: string; enabled: boolean; reload: () => void }) {
  const [busy, lock] = useState(false);
  const [text, write] = useState("");
  const [error, fail] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const { wide, split } = useLayout();
  const touch = window.matchMedia("(pointer: coarse)").matches;
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = "auto";
    const height = field.scrollHeight;
    field.style.height = Math.min(124, Math.max(40, height)) + "px";
    field.style.overflowY = height > 124 ? "auto" : "hidden";
  }, [text, wide, split]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || !text.trim() || busy) return;
    lock(true);
    fail("");
    try {
      await value(database().rpc("send_direct", { p_peer: peer, p_body: text, p_request: crypto.randomUUID() }));
      write("");
      reload();
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }

  return (
    <form className="dm-composer" id="dmform" onSubmit={send}>
      {error && <p role="alert">{error}</p>}
      <div className="dm-inputbox">
        <textarea ref={input} id="dmtext" rows={1} value={text} disabled={!enabled} readOnly={busy} aria-label="메시지 내용"
          enterKeyHint={touch ? "enter" : "send"} placeholder={enabled ? "메시지 보내기" : "통신 중단"}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || touch || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            if (text.trim()) e.currentTarget.form?.requestSubmit();
          }} />
        <button type="submit" className="dm-send" disabled={busy || !text.trim() || !enabled} aria-label="메시지 보내기">
          <Icon name={enabled ? "send" : "lock"} />
        </button>
      </div>
    </form>
  );
}
