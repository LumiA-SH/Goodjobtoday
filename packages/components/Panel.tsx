import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { database, subscribe, value } from "../services";
import { message } from "../utils";
import type { Site, Person, Seat, Account, Article, Profile } from "../types";
import { kinds, titles } from "../constants";

type Row = {
  person: string;
  deadline: string;
  site: Site;
  id: string;
  body: string;
  code: string;
  enabled: boolean;
  used_by: string;
  action: string;
  actor: string;
  target: string;
  created_at: string;
  sender: string;
  recipient: string;
  task: string;
  status: string;
  product: string;
  quantity: number;
  reserved: number;
  version: number;
  active: boolean;
  warning: boolean;
  finished: string;
};
type Summary = { task_id: string; applicants: number; waiting: number; assigned: number; position: number };
type Props = { page: string; site: Site; id: string; go: (page: string) => void };
const tables: Record<string, string> = {
  "통신 설정": "network",
  매뉴얼: "manuals",
  "초대 코드": "invites",
  "운영 로그": "events",
  "경고 및 메모": "notes",
  DM: "messages",
  "보유 물품": "inventory",
  "탐사 이력": "history",
  괴담: "participants",
};
export function Panel({ page, site, id, go }: Props) {
  const db = database();
  const admin = site === "admin";
  const [revision, refresh] = useState(0);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [loaded, ready] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [profile, show] = useState<Profile>();
  const [selected, select] = useState(admin ? "" : id);
  const [scope, filter] = useState<Site>("company");
  const [stock, inventory] = useState<Row[]>([]);
  const [summaries, summarize] = useState<Summary[]>([]);
  const [photo, picture] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      if (["홈", "프로필", "캐릭터 관리", "조직도", "초대 코드"].includes(page)) {
        const directory: { people: Person[]; seats: Seat[]; invites: Row[]; articles: Article[] } = await value(
          db.rpc("signup_directory"),
        );
        const current = admin ? undefined : await value(db.rpc("my_character"));
        if (!active) return;
        setPeople(directory.people);
        setSeats(directory.seats);
        setRows(directory.invites);
        setArticles(directory.articles);
        show(current);
        ready(true);
        return;
      }
      const table = tables[page];
      const [directory, organization, content, records, users, current, items, counts] = await Promise.all([
        value(db.from("characters").select("id,name,alias,site,slot,number").returns<Person[]>()),
        value(db.from("slots").select().returns<Seat[]>()),
        value(db.from("content").select().order("created_at", { ascending: false }).returns<Article[]>()),
        table === "events"
          ? value(db.from("events").select().order("created_at", { ascending: false }).returns<Row[]>())
          : table
            ? value(db.from(table).select().returns<Row[]>())
            : [],
        page === "권한 관리" ? value(db.from("accounts").select().returns<Account[]>()) : [],
        selected ? value<Profile | null>(db.rpc("profile", { p_id: selected })) : undefined,
        !admin ? value(db.from("inventory").select().gt("quantity", 0).returns<Row[]>()) : [],
        page === "괴담" ? value<Summary[] | null>(db.rpc("task_summary")) : [],
      ]);
      if (!active) return;
      summarize(counts ?? []);
      setPeople(directory ?? []);
      setSeats(organization ?? []);
      setArticles(content ?? []);
      setRows(records ?? []);
      setAccounts(users ?? []);
      show(current ?? undefined);
      inventory(items ?? []);
      ready(true);
    }
    void load().catch((e) => {
      if (active) fail(message(e));
    });
    return () => {
      active = false;
    };
  }, [revision, selected, db, page, admin]);
  useEffect(() => {
    if (page !== "프로필") return;
    void db.storage
      .from("portraits")
      .createSignedUrl(id, 600)
      .then(({ data }) => picture(data?.signedUrl ?? ""));
  }, [db, id, page]);
  useEffect(() => {
    if (page !== "DM") return;
    const channel = db
      .channel("inbox")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => refresh((n) => n + 1))
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, [page, db]);
  async function run(action: () => PromiseLike<unknown>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await action();
      refresh((n) => n + 1);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  const rpc = (fn: string, args: object) => value(db.rpc(fn, args));
  const transaction = (
    p_action: string,
    p_target: string | null,
    p_amount = 1,
    p_product: string | null = null,
    p_body = "",
  ) => rpc("transact", { p_request: crypto.randomUUID(), p_action, p_target, p_product, p_amount, p_body });
  const form = (label: string, fields: ReactNode, send: (d: FormData) => PromiseLike<unknown>) => (
    <form
      className="card"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const el = e.currentTarget;
        const data = new FormData(el);
        void run(async () => {
          await send(data);
          el.reset();
        });
      }}
    >
      {fields}
      <button className="btn primary" disabled={busy}>
        {label}
      </button>
    </form>
  );
  const input = (key: string, label: string, type = "text", min = 1) => (
    <div className="field">
      <label>
        {label}
        <input name={key} type={type} min={type === "number" ? min : undefined} required />
      </label>
    </div>
  );
  const amount = input("amount", "수량 / 포인트", "number");
  const name = (key: string) => people.find((p) => p.id === key)?.name ?? key;
  const title = (key: string) => articles.find((a) => a.id === key)?.title ?? key;
  const target = (
    <select name="target" required>
      <option value="">대상 선택</option>
      {people
        .filter((p) => admin || p.id !== id)
        .map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.number}
          </option>
        ))}
    </select>
  );
  const faction = (
    <select value={scope} onChange={(e) => filter(e.target.value as Site)}>
      <option value="company">백일몽</option>
      <option value="agency">초자연재난관리국</option>
    </select>
  );
  const list = articles.filter((a) =>
    page === "홈"
      ? ["공지사항", "일정", "홈 화면 팁"].includes(a.kind)
      : page === "매뉴얼"
        ? a.kind === "괴담"
        : a.kind === page,
  );
  const empty = <p className="sub">등록된 데이터가 없습니다.</p>;
  const action = (label: string, fn: () => PromiseLike<unknown>) => (
    <button className="btn small" disabled={busy} onClick={() => run(fn)}>
      {label}
    </button>
  );
  function render() {
    if (!loaded) return error ? null : <p>불러오는 중…</p>;
    if (page === "통신 설정")
      return rows.map((r) => (
        <div className="card" key={r.site}>
          {titles[r.site]} · {r.enabled ? "ON" : "OFF"}{" "}
          {action(r.enabled ? "통신 중단" : "통신 재개", () =>
            value(db.from("network").update({ enabled: !r.enabled }).eq("site", r.site)),
          )}
        </div>
      ));
    if (page === "권한 관리")
      return accounts.map((a) => (
        <section className="card" key={a.id}>
          {a.display_name} · {a.id}{" "}
          {action(a.staff ? "권한 회수" : "권한 부여", () => rpc("set_staff", { p_id: a.id, p_enabled: !a.staff }))}
        </section>
      ));
    if (page === "초대 코드")
      return (
        <>
          {faction}
          {action("발급", () => rpc("manage_invite", { p_site: scope }))}
          {rows
            .filter((r) => r.site === scope)
            .map((r) => (
              <section key={r.id} className="card">
                {r.code} ·{" "}
                {r.used_by
                  ? name(r.used_by)
                  : action(r.enabled ? "비활성" : "활성", () =>
                      rpc("manage_invite", { p_site: r.site, p_id: r.id, p_enabled: !r.enabled }),
                    )}
              </section>
            ))}
        </>
      );
    if (page === "조직도")
      return seats.map((s) => (
        <div className="card" key={s.id}>
          {s.team} · {s.rank_name} ·{" "}
          {people
            .filter((p) => p.slot === s.id)
            .map((p) => p.name)
            .join(", ") || "공석"}
        </div>
      ));
    if (page === "캐릭터 관리" || page === "프로필")
      return (
        <>
          {admin &&
            people.map((p) => (
              <button className="btn secondary" key={p.id} onClick={() => select(p.id)}>
                {p.name} · {p.number}
              </button>
            ))}
          {profile && profile.id === selected && (
            <section className="card">
              {photo && <img src={photo} width="120" alt="인장" />}
              <h2>
                {profile.name}{profile.alias && " · " + profile.alias}
              </h2>
              <p>
                {profile.number} · {seats.find((s) => s.id === profile.slot)?.team}
              </p>
              <b>{profile.points} P</b>
              {profile.stats.map((v, i) => (
                <p key={i}>
                  {["힘", "민첩", "체력", "지능", "정신"][i]} {v} / {seats.find((s) => s.id === profile.slot)?.maximum}
                </p>
              ))}
              <p>오염도 {profile.pollution}%</p>
              {admin && (
                <div key={JSON.stringify(profile)}>
                  {form(
                    "캐릭터 저장",
                    <>
                      <label>
                        이름
                        <input name="name" defaultValue={profile.name} required />
                      </label>
                      <label>
                        가면 / 요원명
                        <input name="alias" defaultValue={profile.alias ?? ""} />
                      </label>
                      <select name="slot" defaultValue={profile.slot ?? ""}>
                        <option value="">무소속</option>
                        {seats
                          .filter(
                            (s) =>
                              s.site === profile.site &&
                              (profile.slot === s.id || !people.some((p) => p.slot === s.id)),
                          )
                          .map((s) => (
                            <option value={s.id} key={s.id}>
                              {s.team} · {s.rank_name}
                            </option>
                          ))}
                      </select>
                      {profile.stats.map((v, i) => (
                        <label key={i}>
                          {["힘", "민첩", "체력", "지능", "정신"][i]}
                          <input name="stat" type="number" required min="0" defaultValue={v} />
                        </label>
                      ))}
                      <label>
                        오염도
                        <input
                          name="pollution"
                          type="number"
                          min="0"
                          max="100"
                          defaultValue={profile.pollution}
                          required
                        />
                      </label>
                    </>,
                    (d) =>
                      rpc("update_character", {
                        p_id: selected,
                        p_slot: d.get("slot") || null,
                        p_stats: d.getAll("stat").map(Number),
                        p_pollution: Number(d.get("pollution")),
                        p_name: d.get("name"),
                        p_alias: d.get("alias"),
                      }),
                  )}
                </div>
              )}
              {admin
                ? form(
                    "반영",
                    <>
                      <select name="op">
                        <option>지급</option>
                        <option>차감</option>
                      </select>
                      {amount}
                    </>,
                    (d) => transaction(String(d.get("op")), selected, Number(d.get("amount"))),
                  )
                : action("푸시 알림 신청", () => subscribe(site))}
            </section>
          )}
        </>
      );
    if (page === "DM")
      return (
        <>
          {form(
            "전송",
            <>
              {target}
              {input("body", "메시지")}
            </>,
            (d) => transaction("DM", String(d.get("target")), 1, null, String(d.get("body"))),
          )}
          {form(
            "송금",
            <>
              {target}
              {amount}
            </>,
            (d) => transaction("송금", String(d.get("target")), Number(d.get("amount"))),
          )}
          {rows
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .map((r) => (
              <article className="card" key={r.id}>
                <b>{r.sender ? name(r.sender) + " → " + name(r.recipient) : "시스템"}</b>
                <p>{r.body}</p>
                <small>{new Date(r.created_at).toLocaleString()}</small>
              </article>
            ))}
        </>
      );
    if (page === "보유 물품")
      return stock.length
        ? stock.map((r) => (
            <section key={r.product}>
              <h2>
                {title(r.product)} × {r.quantity} · 소지품 {r.reserved}
              </h2>
              {form(
                "전달",
                <>
                  {target}
                  {amount}
                </>,
                (d) => transaction("전달", String(d.get("target")), Number(d.get("amount")), r.product),
              )}
            </section>
          ))
        : empty;
    if (page === "운영 로그" || page === "탐사 이력")
      return rows.length
        ? rows.map((r) => (
            <details className="card" key={r.id}>
              <summary>
                {r.action ?? title(r.task)} · {r.created_at ?? r.finished}
              </summary>
              {JSON.stringify(r)}
            </details>
          ))
        : empty;
    if (page === "경고 및 메모")
      return (
        <>
          {form(
            "등록",
            <>
              {target}
              {input("body", "내용")}
              <label>
                <input name="warning" type="checkbox" />
                경고
              </label>
            </>,
            (d) =>
              value(
                db.from("notes").insert({ target: d.get("target"), body: d.get("body"), warning: d.has("warning") }),
              ),
          )}
          {rows.map((r) => (
            <div className="card" key={r.id}>
              {name(r.target)} · {r.warning ? "경고" : "메모"} · {r.body}{" "}
              {r.active
                ? action("해제", () => value(db.from("notes").update({ active: false }).eq("id", r.id)))
                : "해제됨"}
            </div>
          ))}
        </>
      );
    return (
      <>
        {admin &&
          kinds.includes(page) &&
          form(
            "등록",
            <>
              {faction}
              {["공지사항", "일정", "괴담"].includes(page) && (
                <label>
                  <input name="common" type="checkbox" />
                  공통
                </label>
              )}
              {input("title", "제목")}
              <div className="field">
                <textarea name="body" placeholder="내용" />
              </div>
              {page === "상품" && input("price", "가격", "number", 0)}
              {page === "괴담" && input("capacity", "모집 인원", "number")}
              {page === "일정" && input("start", "시작", "datetime-local")}
            </>,
            (d) =>
              value(
                db.from("content").insert({
                  site: d.has("common") ? null : scope,
                  kind: page,
                  title: d.get("title"),
                  body: d.get("body"),
                  price: d.get("price"),
                  capacity: d.get("capacity"),
                  starts_at: d.has("start") ? new Date(String(d.get("start"))).toISOString() : null,
                }),
              ),
          )}
        {!list.length && empty}
        {list.map((a) => {
          const counts = summaries.find((s) => s.task_id === a.id);
          const related = rows.filter((r) => r.task === a.id);
          const expedition = (p_action: string, p_items: FormDataEntryValue[] = []) =>
            rpc("expedition", { p_request: crypto.randomUUID(), p_task: a.id, p_action, p_items });
          return (
            <article key={a.id} className="card">
              {admin && <small>{a.site ? titles[a.site] : "공통"}</small>}
              <h2>{a.title}</h2>
              <p>{a.body}</p>
              {a.starts_at && <time>{new Date(a.starts_at).toLocaleString()}</time>}
              {admin && page !== "매뉴얼" && (
                <details>
                  <summary>수정</summary>
                  {form(
                    "저장",
                    <>
                      <input name="title" required defaultValue={a.title} />
                      <textarea name="body" defaultValue={a.body} />
                    </>,
                    (d) =>
                      value(
                        db
                          .from("content")
                          .update({ title: d.get("title"), body: d.get("body") })
                          .eq("id", a.id),
                      ),
                  )}
                </details>
              )}
              {admin &&
                page !== "매뉴얼" &&
                action(a.published ? "비공개" : "공개", () =>
                  value(db.from("content").update({ published: !a.published }).eq("id", a.id)),
                )}
              {admin &&
                page === "홈 화면 팁" &&
                action("삭제", async () => {
                  if (window.confirm("이 팁을 삭제하시겠습니까?")) await rpc("remove_tip", { p_id: a.id });
                })}
              {page === "상품" && (
                <>
                  <b>{a.price} P</b>
                  {!admin && form("구매", amount, (d) => transaction("구매", null, Number(d.get("amount")), a.id))}
                </>
              )}
              {page === "괴담" && (
                <>
                  <p>모집 인원 {a.capacity}</p>
                  {counts && (
                    <p>
                      {counts.assigned ? "진행 중" : "모집 중"} · 신청 {counts.applicants} · 대기 {counts.waiting}{" "}
                      {counts.position > 0 ? " · 내 순번 " + counts.position : ""}
                    </p>
                  )}
                  {related.map((r) => (
                    <p key={r.person}>
                      {name(r.person)} · {r.status} {r.deadline && new Date(r.deadline).toLocaleString()}
                    </p>
                  ))}
                  {admin
                    ? action("탐사 종료", () => expedition("종료"))
                    : a.site &&
                      (related.length
                        ? action("취소", () => expedition("취소"))
                        : form(
                            "신청",
                            stock.map((item) => (
                              <label key={item.product}>
                                {title(item.product)}
                                <input
                                  type="number"
                                  name={item.product}
                                  min="0"
                                  max={Math.min(5, item.quantity)}
                                  defaultValue="0"
                                />
                              </label>
                            )),
                            (d) =>
                              expedition(
                                "신청",
                                stock.flatMap((item) => Array(Number(d.get(item.product))).fill(item.product)),
                              ),
                          ))}
                  {!admin && (
                    <button className="btn secondary" onClick={() => go("매뉴얼")}>
                      매뉴얼
                    </button>
                  )}
                </>
              )}
              {page === "매뉴얼" && (
                <>
                  {related.map((r) => (
                    <details key={r.id}>
                      <summary>버전 {r.version}</summary>
                      {r.body}
                    </details>
                  ))}
                  {form(
                    "새 버전 저장",
                    <textarea
                      required
                      name="body"
                      defaultValue={related.find((r) => r.version === related.length)?.body}
                    />,
                    (d) => rpc("save_manual", { p_task: a.id, p_body: d.get("body"), p_version: related.length }),
                  )}
                </>
              )}
            </article>
          );
        })}
      </>
    );
  }
  return (
    <>
      <header className="pagehead">
        <h1>{page}</h1>
      </header>
      {error && <p role="alert">{error}</p>}
      {render()}
    </>
  );
}
