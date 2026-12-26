import { AliasField, CharacterAccount } from "./CharacterAccount";
import { PortraitActions, usePortraits } from "./Portrait";
import { GradeHelp } from "./GradeHelp";
import { DataManagement } from "./DataManagement";
import { Editor, save } from "./Editor";
import { useEffect, useState, type ReactNode } from "react";
import { brand, common, separate, factions, date, money, type Screen, type Faction } from "./portal";
import { database, value } from "../services";
import { message } from "../utils";
import { Icon } from "./Icon";
import { Panel } from "./Panel";

function Tabs({
  items,
  active,
  onChange,
  extra = "",
}: {
  items: string[];
  active: string;
  onChange: (label: string) => void;
  extra?: string;
}) {
  return (
    <div className={"character-view-tabs " + extra} role="group">
      {items.map((label) => (
        <button
          key={label}
          aria-pressed={active === label}
          className={active === label ? "active" : ""}
          onClick={() => onChange(label)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
function Block({
  title,
  children,
  tools,
  style = "",
  help,
}: {
  title: string;
  children: ReactNode;
  tools?: ReactNode;
  style?: string;
  help?: ReactNode;
}) {
  return (
    <section className={"panel " + style}>
      <div className="panelhead">
        {help ? (
          <div className="grade-headline">
            <h2>{title}</h2>
            {help}
          </div>
        ) : (
          <h2>{title}</h2>
        )}
        {tools}
      </div>
      {children}
    </section>
  );
}
const empty = <p className="empty">등록된 데이터가 없습니다.</p>;
function Directory({ screen, select }: { screen: Screen; select: (id: string) => void }) {
  const {
    data: { people, seats },
    page,
    go,
    faction,
  } = screen;
  const teams = [...new Set(seats.map((s) => s.team))];
  const [query, search] = useState("");
  const [filter, choose] = useState("전체 소속");
  const [team, change] = useState(teams[0]);
  const { urls, error: portraitError } = usePortraits(people.map((p) => p.id));
  const org = page === "조직도";
  const ranks = seats.filter((s) => s.team === team);
  const total = ranks.reduce((n, s) => n + s.capacity, 0);
  const members = people.filter((p) => ranks.some((r) => r.id === p.slot));
  const rows = people.filter(
    (p) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (filter === "전체 소속" || (seats.find((s) => s.id === p.slot)?.team ?? "무소속") === filter),
  );
  return (
    <>
      <Tabs
        items={["캐릭터 목록", "조직도"]}
        active={org ? "조직도" : "캐릭터 목록"}
        onChange={(s) => go(s === "조직도" ? s : "캐릭터 관리")}
      />
      {portraitError && <p role="alert">{portraitError}</p>}
      {org ? (
        <section className="panel org-panel">
          <div className="org-team-tabs" role="group">
            {teams.map((t) => (
              <button
                key={t}
                className={team === t ? "active" : ""}
                aria-pressed={team === t}
                onClick={() => change(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="org-team-heading">
            <h2>{team}</h2>
            <small>
              현재 인원 {members.length} / {total}명
            </small>
          </div>
          <div className="org-progress">
            <span style={{ width: (100 * members.length) / total + "%" }} />
          </div>
          <div className={"org-board " + faction}>
            {ranks.map((r, i) => {
              const group = members.filter((p) => p.slot === r.id);
              return (
                <section key={r.id} className={"org-rank " + (r.capacity > 1 ? "wide" : i === 2 ? "single-tail" : "")}>
                  <div className="org-rank-head">
                    <span>{r.rank_name === "과장" ? "과장 (조장)" : r.rank_name}</span>
                    <small>
                      {group.length} / {r.capacity}
                    </small>
                  </div>
                  <div className={"org-people " + (r.capacity === 1 ? "single" : "")}>
                    {Array.from({ length: Math.max(r.capacity, group.length) }, (_, j) =>
                      group[j] ? (
                        <button key={j} className="org-person" onClick={() => select(group[j].id)}>
                          <span className="org-portrait">{urls[group[j].id] ? <img src={urls[group[j].id]} alt="" /> : group[j].name.slice(-2)}</span>
                          <b>{group[j].name}</b>
                        </button>
                      ) : (
                        <div className="org-person vacant" key={j}>
                          <span className="org-portrait">
                            <Icon name="user" />
                          </span>
                          <b>공석</b>
                        </div>
                      ),
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="panel char-list">
          <div className="char-filter">
            <input
              id="character-search"
              placeholder="이름 검색"
              aria-label="이름 검색"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              id="character-team-filter"
              aria-label="소속 필터"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["전체 소속", ...teams, "무소속"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div id="character-list">
            {rows.length ? (
              rows.map((p) => {
                const role = seats.find((s) => s.id === p.slot);
                return (
                  <button className="char-row" key={p.id} onClick={() => select(p.id)}>
                    <span className="char-avatar">{urls[p.id] ? <img src={urls[p.id]} alt="" /> : p.name.slice(-2)}</span>
                    <span className="char-row-copy">
                      <b>{p.name}</b>
                      <small className="char-meta">
                        {p.alias || "미등록"} <span>{p.number}</span>
                      </small>
                      <small>{role ? role.team + " " + role.rank_name : "무소속"}</small>
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="empty">일치하는 캐릭터가 없습니다.</p>
            )}
          </div>
        </section>
      )}
    </>
  );
}
function Invites({ screen, detail, select }: { screen: Screen; detail: string; select: (id: string) => void }) {
  const { data, faction, go, page, reload } = screen;
  const invite = data.invites.find((i) => i.id === detail);
  const [site, change] = useState(faction);
  const [busy, lock] = useState(false);
  const [error, fail] = useState("");
  const [enabled, toggle] = useState(invite?.enabled ?? true);
  async function save() {
    if (busy) return;
    lock(true);
    try {
      await value(database().rpc("manage_invite", { p_site: site, p_id: invite?.id ?? null, p_enabled: enabled }));
      select("");
      if (site !== faction) go(page, site);
      else reload();
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  if (detail)
    return (
      <>
        <Block
          title={invite ? "초대 코드 상세" : "초대 코드 생성"}
          tools={invite?.used_by && <span className="label end">사용 완료</span>}
        >
          <form
            id="ops-invite-form"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="field">
              <label>초대 코드</label>
              <input value={invite?.code ?? ""} placeholder="저장 시 24자리 코드 자동 생성" readOnly />
            </div>
            <div className="field">
              <label>가입 가능 진영</label>
              <select value={site} disabled={!!invite} onChange={(e) => change(e.target.value as Faction)}>
                {factions.map((f) => (
                  <option key={f} value={f}>
                    {brand[f]}
                  </option>
                ))}
              </select>
            </div>
            <p className="sub">초대 코드는 한 계정만 가입할 수 있는 1회용 코드입니다.</p>
            {invite && !invite.used_by && (
              <label className="ops-check">
                <input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} /> 활성화
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            {!invite?.used_by && (
              <div className="actions">
                <button className="btn" type="button" onClick={() => select("")}>
                  취소
                </button>
                <button className="btn primary" disabled={busy}>
                  저장
                </button>
              </div>
            )}
          </form>
        </Block>
        {invite && (
          <Block title="가입 계정" tools={<span className="sub">{invite.used_by ? 1 : 0}건</span>}>
            {invite.used_by ? (
              <div className="ops-log-row">
                <b>{invite.name}</b>
                <p className="sub">{date(invite.date)}</p>
              </div>
            ) : (
              <p className="empty">사용 이력이 없습니다.</p>
            )}
          </Block>
        )}
      </>
    );
  return (
    <>
      <Tabs
        extra="ops-invite-tabs"
        items={["백일몽", "초자연재난관리국"]}
        active={faction === "company" ? "백일몽" : brand.agency}
        onChange={(s) => go(page, s === "백일몽" ? "company" : "agency")}
      />
      <Block
        title="초대 코드 목록"
        tools={
          <button className="btn primary" onClick={() => select("new")}>
            + 코드 생성
          </button>
        }
      >
        {data.invites.length ? (
          data.invites.map((i) => (
            <button key={i.id} className="ops-invite-row" onClick={() => select(i.id)}>
              <span className="grow">
                <strong>{i.code}</strong>
                {i.name && <small className="ops-invite-user">{i.name}</small>}
              </span>
              <span className={"label " + (i.enabled ? "ok" : "end")}>
                {i.used_by ? "사용 완료" : i.enabled ? "미사용" : "비활성"}
              </span>
              <span className="sub">›</span>
            </button>
          ))
        ) : (
          <p className="empty">등록된 초대 코드가 없습니다.</p>
        )}
      </Block>
    </>
  );
}
function PermissionAvatar({ person, photo }: { person: Screen["data"]["accounts"][number]; photo?: string }) {
  const [failed, setFailed] = useState("");
  return (
    <span className="permission-avatar">
      {photo && photo !== failed ? (
        <img src={photo} alt={person.name + " 인장"} loading="lazy" onError={() => setFailed(photo)} />
      ) : person.root ? (
        <span className="permission-avatar-icon">◆</span>
      ) : (
        (person.name || person.login).slice(-2)
      )}
    </span>
  );
}

type SignupRequest = { id: string; name: string; login: string; requestedAt: string };

function SignupRequests({ reload }: { reload: () => void }) {
  const [requests, setRequests] = useState<SignupRequest[]>();
  const [processing, setProcessing] = useState("");
  const [notice, setNotice] = useState("");
  const [error, report] = useState("");
  const [revision, refresh] = useState(0);

  useEffect(() => {
    if (processing) return;
    let active = true;
    async function load() {
      try {
        const rows: SignupRequest[] = await value(database().rpc("cms_requests"));
        if (active) {
          setRequests(rows);
          report("");
        }
      } catch (e) {
        if (active) report(message(e));
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [processing, revision]);

  async function approve(request: SignupRequest) {
    if (processing || !window.confirm(request.name + " (" + request.login + ") 님의 가입을 승인하고 운영 권한을 부여할까요?")) return;
    setProcessing(request.id);
    setNotice("");
    try {
      await value(database().rpc("approve_cms_request", { p_user: request.id }));
      setRequests((rows) => rows?.filter((row) => row.id !== request.id));
      setNotice(request.login + " 님의 가입을 승인했습니다.");
      reload();
    } catch (e) {
      setNotice(message(e));
    } finally {
      setProcessing("");
    }
  }

  return (
    <Block title="회원가입 신청" style="permission-panel" tools={
      <button type="button" className="btn" disabled={!!processing} onClick={() => refresh((n) => n + 1)}>새로고침</button>
    }>
      <p className="permission-help">승인하면 CMS 계정이 생성되고 운영 권한이 부여됩니다.</p>
      {notice && <p role="status">{notice}</p>}
      {error ? <p role="alert">{error}</p> : (
        <>
          <div className="permission-list-header">
            <span>승인 대기 {requests?.length ?? "…"}건</span>
            <span>가입 승인</span>
          </div>
          <div className="permission-list">
            {requests?.map((request) => (
              <div key={request.id} className="permission-row">
                <span className="permission-avatar">{request.name.slice(-2)}</span>
                <div className="permission-details">
                  <div className="permission-name">{request.name}</div>
                  <div className="permission-identity">
                    <span>ID {request.login}</span>
                    <time dateTime={request.requestedAt}>{new Date(request.requestedAt).toLocaleString("ko-KR")}</time>
                  </div>
                </div>
                <div className="permission-control">
                  <button type="button" className="btn primary" disabled={!!processing} onClick={() => approve(request)}>
                    {processing === request.id ? "처리 중…" : "승인"}
                  </button>
                </div>
              </div>
            ))}
            {!requests?.length && (
              <div className="permission-empty">{requests ? "대기 중인 신청이 없습니다." : "신청을 불러오는 중…"}</div>
            )}
          </div>
        </>
      )}
    </Block>
  );
}

function Accounts({ data, account, reload }: Screen) {
  const [query, search] = useState("");
  const photos = usePortraits(data.accounts.filter((a) => a.site).map((a) => a.id));
  const root = data.accounts.some((a) => a.id === account.id && a.root);
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [status, report] = useState("");
  const [busy, lock] = useState(false);
  const count = Object.keys(changes).length;
  function flip(id: string, current: boolean) {
    report("");
    setChanges((previous) => {
      const next = { ...previous };
      if (id in previous) delete next[id];
      else next[id] = !current;
      return next;
    });
  }
  async function commit() {
    if (!count || busy || !root) return;
    lock(true);
    try {
      await value(database().rpc("save_runner_staff", { p_changes: changes }));
      setChanges({});
      report("권한 변경을 저장했습니다.");
      reload();
    } catch (e) {
      report(message(e));
    } finally {
      lock(false);
    }
  }
  const rows = data.accounts.filter((a) => (a.login + " " + a.name).toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      {root && <SignupRequests reload={reload} />}
      <Block
        title="운영 권한 관리"
        style="permission-panel"
        tools={
          <span className="sub">
            총 {data.accounts.length}개 계정 · 운영 권한 {data.accounts.filter((a) => a.staff).length}개
          </span>
        }
      >
        <p className="permission-help">
          CMS 가입자와 기존 러너에게 운영 권한을 부여할 수 있습니다. 권한을 받으면 같은 아이디로 양 진영에 로그인할 수 있습니다.
        </p>
        <div className="permission-search-wrap">
          <label htmlFor="permission-search">ID / 캐릭터 이름 검색</label>
          <input
            type="search"
            id="permission-search"
            placeholder="아이디 또는 캐릭터 이름 입력"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <span className="permission-search-icon">⌕</span>
        </div>
        {photos.error && <p role="alert">{photos.error}</p>}
        <div className="permission-list-header">
          <span>계정 정보</span>
          <span>운영진 권한</span>
        </div>
        <div className="permission-list">
          {rows.map((a) => (
            <div className={"permission-row " + (a.id in changes ? "pending" : "")} key={a.id}>
              <PermissionAvatar person={a} photo={photos.urls[a.id]} />
              <div className="permission-details">
                <div className="permission-name">
                  {a.name}{" "}
                  {!a.site && <span className="permission-faction">CMS</span>}
                  {a.site && (
                    <span className={"permission-faction " + a.site}>
                      {a.site === "company" ? "백일몽" : "재난관리국"}
                    </span>
                  )}
                </div>
                <div className="permission-identity">
                  <span>ID {a.login}</span>
                </div>
              </div>
              <div className="permission-control">
                {a.root ? (
                  <span className="permission-root">기본 관리자</span>
                ) : (
                  <button
                    className={"permission-toggle " + ((changes[a.id] ?? a.staff) ? "active" : "")}
                    disabled={!root || busy}
                    aria-label={a.login + " 운영 권한"}
                    onClick={() => flip(a.id, a.staff)}
                    role="switch"
                    aria-checked={changes[a.id] ?? a.staff}
                  >
                    <span className="permission-toggle-track">
                      <i />
                    </span>
                    <span className="permission-toggle-label">
                      {(changes[a.id] ?? a.staff) ? "권한 있음" : "권한 없음"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ))}
          {!rows.length && <div className="permission-empty">일치하는 계정이 없습니다.</div>}
        </div>
        <div className="permission-actions">
          <span role="status" className="permission-save-note">
            {status ||
              (root
                ? count
                  ? "변경 예정 " + count + "건 · 아직 저장되지 않았습니다."
                  : "모든 변경사항이 저장되어 있습니다."
                : "최고 관리자만 권한을 변경할 수 있습니다.")}
          </span>
          {root && (
            <button className="btn primary permission-save" disabled={!count || busy} onClick={commit}>
              {busy ? "저장 중…" : count ? "변경사항 저장 (" + count + ")" : "변경사항 저장"}
            </button>
          )}
        </div>
      </Block>
    </>
  );
}
function Logs({ data }: Screen) {
  const [tab, choose] = useState("운영진 로그");
  const [query, search] = useState("");
  const [faction, filter] = useState("");
  const [category, kind] = useState("");
  const [start, from] = useState("");
  const [end, to] = useState("");
  const actor = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? "시스템";
  const rows = data.logs.filter((l) => {
    const day = l.date.slice(0, 10);
    return (
      (tab === "운영진 로그") === (l.type !== "user" || data.accounts.some((a) => a.id === l.actor && a.staff)) &&
      (!faction || faction === l.site) &&
      (!category || category === l.category) &&
      (!start || day >= start) &&
      (!end || day <= end) &&
      (actor(l.actor) + " " + l.action).includes(query.trim())
    );
  });
  return (
    <>
      <Tabs items={["플레이어 로그", "운영진 로그"]} active={tab} onChange={choose} />
      <section className="panel">
        <div className="ops-filter-grid ops-period-filters">
          <input placeholder="캐릭터명, 작업 내용 검색" value={query} onChange={(e) => search(e.target.value)} />
          <select aria-label="진영" onChange={(e) => filter(e.target.value)}>
            <option value="">전체 진영</option>
            {factions.map((f) => (
              <option key={f} value={f}>
                {brand[f]}
              </option>
            ))}
          </select>
          <select aria-label="유형" onChange={(e) => kind(e.target.value)}>
            <option value="">전체 유형</option>
            {[...new Set(data.logs.map((l) => l.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <div className="ops-period">
            <label htmlFor="from">부터</label>
            <input id="from" type="date" onChange={(e) => from(e.target.value)} />
          </div>
          <div className="ops-period">
            <label htmlFor="until">까지</label>
            <input id="until" type="date" onChange={(e) => to(e.target.value)} />
          </div>
        </div>
        <div className="panelhead ops-log-head">
          <h2>작업 기록</h2>
          <span className="sub">총 {rows.length}건</span>
        </div>
        <div className="ops-logs">
          {rows.length
            ? rows.map((l) => (
                <div className="ops-log-row" key={l.id}>
                  <div className="grow">
                    <b>{actor(l.actor)}</b>
                    <p className="sub">{new Date(l.date).toLocaleString("ko-KR")}</p>
                  </div>
                  <span className="label">{l.action}</span>
                </div>
              ))
            : empty}
        </div>
      </section>
    </>
  );
}
export default function Admin(screen: Screen) {
  const { page, faction, go, data, account } = screen;
  const [networkError, report] = useState("");
  const [changing, lock] = useState(false);
  const [detail, select] = useState("");
  const [tab, change] = useState("캐릭터 정보");
  const name =
    page === "조직도"
      ? separate["캐릭터 관리"]
      : page === "상품" && faction === "agency"
        ? "보급소 관리"
        : (common[page] ?? separate[page] ?? page);
  const tasks = data.tasks.filter((t) => (page === "공동 괴담" ? t.joint : !t.joint));
  const newButton = (label: string) => (
    <button className="btn primary" onClick={() => select("new")}>
      + {label}
    </button>
  );
  const person = data.people.find((p) => p.id === detail);
  const photos = usePortraits(person ? [person.id] : []);
  const role = data.seats.find((s) => s.id === person?.slot);

  const legacy = <Panel site="admin" page={page === "공동 괴담" ? "괴담" : page} id={account.id} go={go} />;
  function content() {
    if (page === "초대 코드") return <Invites key={detail} screen={screen} select={select} detail={detail} />;
    if (page === "운영 로그") return <Logs {...screen} />;
    if (page === "권한 관리") return <Accounts {...screen} />;
    if (person)
      return (
        <>
          <Tabs
            items={["캐릭터 정보", "계정 정보", "활동 이력"]}
            extra="ops-account-tabs"
            active={tab}
            onChange={change}
          />
          {tab === "캐릭터 정보" ? (
            <div className="char-editor">
              <Block title="기본 정보">
                <div className="character-identity identity-v15">
                  <div className="identity-portrait">
                    <div className="previewphoto">
                      {photos.urls[person.id] ? <img src={photos.urls[person.id]} alt="캐릭터 인장" /> : person.name.slice(-2)}
                    </div>
                    <PortraitActions id={person.id} photos={photos} />
                  </div>
                  <div className="identity-fields">
                    <div className="field">
                      <label>이름</label>
                      <input value={person.name} readOnly />
                    </div>
                    <div className="identity-pair">
                      <AliasField key={JSON.stringify([person.id, person.alias])} person={person} reload={screen.reload} />
                      <div className="field">
                        <label>{faction === "company" ? "사원번호" : "요원번호"}</label>
                        <input value={person.number ?? ""} readOnly />
                      </div>
                    </div>
                    <div className="identity-pair">
                      <div className="field">
                        <label>소속</label>
                        <input value={role?.team ?? "무소속"} readOnly />
                      </div>
                      <div className="field">
                        <label>직급</label>
                        <input value={role?.rank_name ?? "미배정"} readOnly />
                      </div>
                    </div>
                    <p className="sub">최대 능력치는 직급에 따라 결정됩니다.</p>
                  </div>
                </div>
              </Block>
            </div>
          ) : (
            <CharacterAccount key={person.id} person={person} role={role} photo={photos.urls[person.id]} tab={tab} />
          )}
        </>
      );
    if (page === "캐릭터 관리" || page === "조직도") return <Directory screen={screen} select={select} />;
    if (page === "데이터 관리") return <DataManagement />;
    if (detail === "new" || (detail && ["일정", "공지사항"].includes(page)))
      return <Editor screen={screen} detail={detail} close={() => select("")} />;
    if (page === "홈 화면 팁")
      return (
        <Block title="홈 화면 팁 목록" tools={newButton("팁 등록")}>
          {data.tips.length
            ? data.tips.map((tip, i) => (
                <div className="ops-log-row" key={i}>
                  {tip}
                </div>
              ))
            : empty}
        </Block>
      );
    if (page === "통신 설정")
      return (
        <>
          {networkError && <p role="alert">{networkError}</p>}
          <Block title="DM 통신 제어">
            <p className="sub">진영별 DM 기능을 독립적으로 잠그거나 해제합니다.</p>
            <div className="task-rosters" style={{ marginTop: 14 }}>
              {data.networks.map((n) => (
                <div className="task-roster" key={n.site}>
                  <div className="panelhead" style={{ marginBottom: 0 }}>
                    <div>
                      <h3>{brand[n.site]}</h3>
                      <span className={"label " + (n.enabled ? "ok" : "active")}>
                        {n.enabled ? "ON / 정상" : "OFF / 통신 장애"}
                      </span>
                    </div>
                    <button
                      className="btn primary"
                      disabled={changing}
                      onClick={async () => {
                        lock(true);
                        report("");
                        try {
                          await save(n.site, "network", { enabled: !n.enabled });
                          screen.reload();
                        } catch (e) {
                          report(message(e));
                        } finally {
                          lock(false);
                        }
                      }}
                    >
                      {n.enabled ? "DM 잠금" : "DM 잠금 해제"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Block>
          <Block
            title="홈 화면 팁 관리"
            tools={
              <button className="btn" onClick={() => go("홈 화면 팁")}>
                관리
              </button>
            }
          >
            {data.tips.length ? data.tips.map((t, i) => <p key={i}>{t}</p>) : empty}
          </Block>
        </>
      );
    if (page === "등급표")
      return (
        <section className="panel grade-edit">
          <div className="grade-edit-head">
            <span>등급명</span>
            <span>설명</span>
          </div>
          <div className="grade-edit-list">
            {data.grades.length
              ? data.grades.map((g) => (
                  <div className="grade-edit-row" key={g.id}>
                    <div className="grade-name-field">
                      <span className="grade-color-preview" style={{ background: g.color }} />
                      <input readOnly value={g.name} />
                    </div>
                    <textarea readOnly rows={2} value={g.description} />
                  </div>
                ))
              : empty}
          </div>
        </section>
      );
    if (detail) {
      const item = [...data.notices, ...data.calendar, ...data.tasks].find((a) => a.id === detail);
      const product = data.products.find((p) => p.id === detail);
      if (item)
        return (
          <Block title={item.title}>
            <p>{item.body}</p>
          </Block>
        );
      if (product)
        return (
          <Block title={product.title}>
            {product.options.map((o) => (
              <div className="ops-log-row" key={o.id}>
                {o.name} · {money(o.price)}
                <p className="sub">{o.body}</p>
              </div>
            ))}
          </Block>
        );
      return legacy;
    }
    if (page === "상품")
      return (
        <Block title="상품 목록" style="shop-admin-list" tools={newButton("상품 등록")}>
          <div className="shop-admin-rows">
            {data.products.length
              ? data.products.map((p) => (
                  <button className="shop-admin-row" key={p.id} onClick={() => select(p.id)}>
                    <span className="shop-list-image">
                      <Icon name="box" />
                    </span>
                    <span className="shop-list-copy">
                      <b>{p.title}</b>
                      <small>
                        {p.category} / 옵션 {p.options.length}개
                      </small>
                    </span>
                    <strong className="shop-list-price">{money(p.options[0]?.price)}</strong>
                  </button>
                ))
              : empty}
          </div>
        </Block>
      );
    if (page === "매뉴얼")
      return (
        <Block title="매뉴얼 목록" tools={<span className="sub">총 {data.tasks.length}건</span>}>
          <div className="admin-manual-list">
            {data.tasks.length
              ? data.tasks.map((t) => (
                  <button className="admin-manual-row" key={t.id} onClick={() => select(t.id)}>
                    {t.title} · {t.code}
                  </button>
                ))
              : empty}
          </div>
        </Block>
      );
    if (page === "괴담" || page === "공동 괴담")
      return (
        <Block
          title={page === "괴담" ? "업무 목록" : "공동 괴담 목록"}
          help={page === "괴담" ? <GradeHelp admin grades={data.grades} /> : undefined}
          tools={newButton("업무 등록")}
        >
          {tasks.length ? (
            <>
              <div className="task-list-head">
                <span>업무</span>
                <span>상태</span>
                <span>모집 인원</span>
              </div>
              <div className="task-list">
                {tasks.map((t) => (
                  <button key={t.id} className="task-list-row" onClick={() => select(t.id)}>
                    <span className="task-list-name">{t.title}</span>
                    <span className="label">{t.status}</span>
                    <span className="task-list-count">{t.capacity}명</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            empty
          )}
        </Block>
      );
    if (page === "공지사항" || page === "일정") {
      const notice = page === "공지사항";
      const rows = notice ? data.notices : data.calendar;
      return (
        <Block title={notice ? "공지 목록" : "등록 일정"} tools={newButton(notice ? "공지 작성" : "일정 추가")}>
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  {(notice ? ["제목", "분류", "등록일", ""] : ["날짜", "일정", ""]).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map((r) => (
                    <tr key={r.id}>
                      {notice ? (
                        <>
                          <td data-label="제목">{r.title}</td>
                          <td data-label="분류">
                            <span className="label">{r.category}</span>
                          </td>
                          <td data-label="등록일">{date(r.date)}</td>
                        </>
                      ) : (
                        <>
                          <td data-label="날짜">{r.date}</td>
                          <td data-label="일정">{r.title}</td>
                        </>
                      )}
                      <td>
                        <button className="btn" onClick={() => select(r.id)}>
                          상세
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="empty" colSpan={notice ? 4 : 3}>
                      등록된 데이터가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Block>
      );
    }
    return legacy;
  }
  return (
    <>
      <header className="pagehead">
        <div>
          <p className="sub admin-scope">{common[page] ? "통합 운영" : brand[faction]}</p>
          <h1>
            {detail ? (
              <button
                className="admin-back-title"
                onClick={() => {
                  select("");
                  change("캐릭터 정보");
                }}
              >
                ‹ {name}
              </button>
            ) : (
              name
            )}
          </h1>
        </div>
        {["공지사항", "홈 화면 팁"].includes(page) && (
          <div className={"factionselect " + faction}>
            {factions.map((f) => (
              <button key={f} className={f === faction ? "active" : ""} onClick={() => go(page, f)}>
                {f === "company" ? "백일몽" : "재난관리국"}
              </button>
            ))}
          </div>
        )}
      </header>
      {content()}
    </>
  );
}
