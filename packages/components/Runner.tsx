import { PortraitActions, usePortraits } from "./Portrait";
import { DirectoryDialog } from "./DirectoryDialog";
import { useLayout, useListSelection } from "../hooks";
import { GradeHelp } from "./GradeHelp";
import { StaffCharacter } from "./CharacterFields";
import { Fragment, useState, useEffect, useRef } from "react";
import { brand, money, date, type Assignment, type Screen, type Task } from "./portal";
import { Icon } from "./Icon";
import { PushToggle } from "./PushToggle";
import { HomeInbox, Records, useRecords } from "./Records";
import { Manual } from "./Manual";
import { Stats } from "./Stats";
import "./runner-extras.css";

function Empty({ label, desc, icon = "inbox" }: { label: string; desc?: string; icon?: string }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <b>{label}</b>
      {desc && <p className="sub">{desc}</p>}
    </div>
  );
}
function BadgeCode() {
  const [pattern] = useState(() => {
    let path = "";
    for (let y = 0; y < 29; y++) {
      for (let x = 0; x < 29; x++) {
        if ((x < 8 && (y < 8 || y > 20)) || (x > 20 && y < 8)) continue;
        if (Math.random() < 0.5) path += "M" + x + " " + y + "h1v1h-1z";
      }
    }
    return path;
  });
  return (
    <svg className="id-qr" viewBox="-2 -2 33 33" aria-hidden="true" shapeRendering="crispEdges" fill="#111">
      <path d={pattern} />
      {["0 0", "22 0", "0 22"].map((position) => (
        <path key={position} transform={"translate(" + position + ")"} fillRule="evenodd"
          d="M0 0h7v7H0z M1 1h5v5H1z M2 2h3v3H2z" />
      ))}
    </svg>
  );
}

function fitHome() {
  const main = document.querySelector('.main[data-page="home"]');
  const duty = main?.querySelector<HTMLElement>(".home-duty");
  const wallet = main?.querySelector(".home-wallet");
  const nav = document.querySelector(".bottomnav");
  if (!duty || !wallet || !nav) return;
  duty.style.height = "";
  duty.style.minHeight = "";
  const top = nav.getBoundingClientRect().top;
  if (window.matchMedia("(min-width: 760px)").matches || top <= 0 || main?.querySelector(".stats-expanded, .duty-assigned")) return;
  const excess = Math.ceil(wallet.getBoundingClientRect().bottom + window.scrollY + 6 - top);
  if (excess <= 0) return;
  const height = duty.getBoundingClientRect().height;
  const minimum = innerHeight <= 680 ? 102 : innerHeight <= 800 ? 112 : 128;
  const target = Math.max(minimum, height - excess);
  if (target >= height) return;
  duty.style.height = duty.style.minHeight = target + "px";
  if (duty.scrollHeight > duty.clientHeight)
    duty.style.height = duty.style.minHeight = target + duty.scrollHeight - duty.clientHeight + "px";
}

function ProfileHistory({ screen, wide }: { screen: Screen; wide: boolean }) {
  const { records, error } = useRecords(screen);
  const history = records?.history;
  const open = () => screen.go("탐사 이력");
  return (
    <section className="card profile-history">
      <div className="sectionhead">
        <h2>괴담 조사 이력</h2>
        <button className="history-all-link" onClick={open}>
          {history ? (wide ? "전체 보기 (" + history.length + ")" : "총 " + history.length + "건") : "전체 보기"}
          <Icon name="right" small />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!history && !error && <p className="sub">불러오는 중…</p>}
      {history?.length === 0 && <Empty label="조사 이력이 없습니다." icon="tasks" />}
      {history?.slice(0, 3).map((h) => (
        <button className="listrow history-row" key={h.id} onClick={open}>
          <Icon name="check" small />
          <span className="grow">
            <span className="title">{h.title}</span>
            <span className="sub">{h.code} · 조사 완료</span>
          </span>
          <Icon name="right" small />
        </button>
      ))}
    </section>
  );
}

const workState = {
  queued: { phase: "waiting", label: "대기 중", message: "탐사 업무 대기 중입니다." },
  recruiting: { phase: "waiting", label: "모집 중", message: "탐사 업무 대기 중입니다." },
  ready: { phase: "ready", label: "진입 대기", message: "탐사 업무가 배정되었습니다." },
  in_progress: { phase: "active", label: "진행 중", message: "탐사 업무 진행 중입니다." },
};

function WorkGreeting({ title, phase }: { title: string; phase: string }) {
  const ticker = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const box = ticker.current;
    const copy = box?.querySelector(".work-copy");
    if (!box || !copy) return;
    const root = box.closest("#app");
    root?.setAttribute("data-home-phase", phase);
    const observer = new ResizeObserver(() => {
      const width = copy.getBoundingClientRect().width;
      const step = Math.ceil(width) + 32;
      box.style.setProperty("--ticker-step", step + "px");
      box.style.setProperty("--ticker-duration", Math.max(7, step / 26 / 0.88).toFixed(2) + "s");
      box.classList.toggle("is-overflowing", width > box.clientWidth + 1);
    });
    observer.observe(box);
    observer.observe(copy);
    return () => {
      root?.removeAttribute("data-home-phase");
      observer.disconnect();
    };
  }, [phase, title]);

  return (
    <>
      <span className="work-state-dot" />
      <h1 className="work-ticker" ref={ticker} title={title}>
        <span className="work-track">
          <span className="work-copy">{title}</span>
          <span className="work-copy work-repeat" aria-hidden="true">{title}</span>
        </span>
      </h1>
    </>
  );
}

type DutyProps = { screen: Screen; task: Task; assignment: Assignment; wide: boolean };

function AssignedDuty({ screen, task, assignment, wide }: DutyProps) {
  const { participants, status, imageUrl, queuePosition, deadline } = assignment;
  const grade = screen.data.grades.find((g) => g.id === task.grade);
  const count = participants.length + "/" + task.capacity;
  const badge = (
    <span className={status === "in_progress" ? "tag alert" : "tag wait"}>
      {status === "recruiting" && count + " "}{workState[status].label}
    </span>
  );
  const limit = deadline && new Date(deadline).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });

  return (
    <div className="duty-assigned">
      <div className="row between duty-title">
        <h3>{task.title}</h3>
        {wide && (
          <div className="brief-id">
            {grade && <span className="grade-badge" style={{ background: grade.color, color: grade.ink }}>{grade.name}</span>}
            <span className="mono">{task.code}</span>
          </div>
        )}
        {!imageUrl && badge}
      </div>
      {imageUrl && (
        <div className="duty-image">
          <img src={imageUrl} alt={task.title + " 현장 이미지"} />
          <div className="duty-overlay">{badge}</div>
        </div>
      )}
      {wide && (
        <div className="duty-brief">
          <p>{task.body}</p>
          <div className="duty-roster">
            <b>참여자 {count}</b>
            <div>
              {!participants.length && <span className="work-muted">없음</span>}
              {participants.map((person, i) => (
                <Fragment key={person.id}>
                  {i > 0 && " · "}
                  <span className={person.id === screen.account.id ? "work-self" : undefined}>{person.name}</span>
                </Fragment>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="duty-bottom">
        <div className="work-manual-line">
          {task.manualVersions?.length ? (
            <button className="work-manual-link" onClick={() => screen.go("매뉴얼", undefined, task.id)}>
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 6v14M3 5c3-1 6-1 9 2 3-3 6-3 9-2v14c-3-1-6-1-9 1-3-2-6-2-9-1z" />
              </svg>
              <span>매뉴얼 보기</span>
              <Icon name="right" small />
            </button>
          ) : (
            <span className="work-manual-absent">
              <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v6m0 4h.01" />
              </svg>
              <span>매뉴얼 없음</span>
            </span>
          )}
        </div>
        {status === "queued" && queuePosition != null && <span className="duty-caption">대기 순번 {queuePosition}번</span>}
        {status === "ready" && <span className="duty-caption">{limit ? "진입 기한 " + limit : "DM 확인"}</span>}
      </div>
    </div>
  );
}

function CharacterRegistration({ account, data, go }: Screen) {
  if (!account.staff || account.site || data.profile) return null;
  return (
    <button className="btn full" onClick={() => go("캐릭터 등록")}>
      캐릭터 등록
    </button>
  );
}

function RunnerSettings({ screen }: { screen: Screen }) {
  const { account, data, faction, logout } = screen;
  const profile = data.profile;
  const photos = usePortraits(profile ? [account.id] : []);
  const photo = photos.urls[account.id];

  return (
    <div className="card runner-settings">
      {profile && (
        <>
          <section className="settings-row settings-portrait">
            <div className="settings-photo">
              {photo ? <img src={photo} alt="캐릭터 인장" /> : <Icon name="user" />}
            </div>
            <div className="settings-label">
              <h2>캐릭터 인장</h2>
              <p className="sub">JPG, PNG, WebP</p>
            </div>
            <PortraitActions id={account.id} photos={photos} />
          </section>
          <PushToggle site={faction} />
        </>
      )}
      <section className="settings-row">
        <div className="settings-label">
          <h2>계정</h2>
          <p className="sub">{account.display_name}</p>
        </div>
        <button className="btn secondary" onClick={logout}>
          <Icon name="logout" small /> 로그아웃
        </button>
        <CharacterRegistration {...screen} />
      </section>
    </div>
  );
}

function Identity(screen: Screen) {
  const { wide, split } = useLayout();
  const { data, account, faction, page, go } = screen;
  const p = data.profile;
  const agency = faction === "agency";
  const photos = usePortraits(p ? [account.id] : []);
  const photo = p && photos.urls[account.id];
  const portrait = photo ? (
    <img src={photo} alt="캐릭터 인장" />
  ) : (
    <span className="portrait-empty">
      <Icon name={p ? "user" : "shield"} />
    </span>
  );
  const name = p?.name ?? account.display_name;
  const team = p?.team ?? (p ? "무소속" : "통합 운영진");
  const role = p?.rank ?? (p ? "미배정" : null);
  const number = p?.number ?? (p ? "" : "CMS");
  const hour = new Date().getHours();
  const greeting =
    hour < 6
      ? "오늘도 안전한 근무 되십시오."
      : hour < 12
        ? "좋은 아침입니다."
        : hour < 18
          ? "좋은 오후입니다."
          : "오늘도 수고 많으십니다.";
  const [seed] = useState(() => Math.random());
  const tip = data.tips[Math.floor(seed * data.tips.length)];
  const notices = data.notices.slice(0, split ? 3 : 1);
  const assignment = p && data.assignment;
  const task = assignment && data.tasks.find((t) => t.id === assignment.taskId && t.status !== "완료");
  const state = assignment && workState[assignment.status];

  if (page === "프로필")
    return (
      <>
        <div className="compact-pagehead">
          <h1>{agency ? "요원정보" : "사원정보"}</h1>
          <span className="tiny">{agency ? "PERSONNEL RECORD" : "EMPLOYEE RECORD"}</span>
        </div>
        <div className="profile-record-layout">
          <section className="card profile-hero" aria-label="개인 인사기록">
            <div className="profile-hero-photo">{portrait}</div>
            <div className="profile-hero-info">
              <div className="profile-hero-name">
                <span className="eyebrow mono">{number}</span>
                <div className="profile-affiliation">
                  <span>{team}</span>
                  {role && <span>{role}</span>}
                </div>
                <h2>
                  {p?.alias && <span className="profile-alias">{p.alias} </span>}
                  {name}
                </h2>
              </div>
              <CharacterRegistration {...screen} />
            </div>
            <div className="profile-scroll-cue" aria-hidden="true">
              <Icon name="down" small />
            </div>
          </section>
          {p && (
            <>
              <Stats profile={p} always />
              <button className="card profile-points point-profile-trigger" onClick={() => go("포인트")}>
                <div className="sectionhead profile-points-main">
                  <h2>보유 포인트</h2>
                  <strong className="mono">{money(p.points)}</strong>
                </div>
                <span className="profile-points-foot">
                  내역 보기 <Icon name="right" small />
                </span>
              </button>
              <ProfileHistory screen={screen} wide={wide} />
              <section className="card profile-goods">
                <div className="sectionhead">
                  <h2>보유 물품</h2>
                </div>
                <button className="btn secondary full" onClick={() => go("보유 물품")}>
                  {wide ? "목록 보기" : "보유 목록 확인"}
                </button>
              </section>
            </>
          )}
        </div>
      </>
    );
  return (
    <>
      <div className="compact-pagehead home-greeting">
        {task && state ? (
          <WorkGreeting title={task.title + " " + state.message} phase={state.phase} />
        ) : (
          <h1>{greeting}</h1>
        )}
      </div>
      <div className="homegrid home-v3 home-v4 home-v5">
        <div className="home-identity">
          <section className="employee-badge unified-id id-v4" aria-label={agency ? "요원증" : "사원증"}>
            <header className="id-header">
              <div className="id-company">
                <img className="brand-logo" src={import.meta.env.BASE_URL + "logo.webp"} alt="" />
                <div>
                  <b>{brand[faction]}</b>
                  <small>{agency ? "DISASTER RESPONSE BUREAU" : "BAEGILMONG CO., LTD."}</small>
                </div>
              </div>
              <div className="id-header-end">
                <span className="id-label">{agency ? "요원증" : "ID CARD"}</span>
              </div>
            </header>
            <div className="id-body">
              <div className="id-portrait">{portrait}</div>
              <div className="id-credentials">
                <div className="id-serial mono">{number}</div>
                <div className="id-person">
                  <div className="id-affiliation">
                    <span className="id-team">{team}</span>
                    {role && <span className="id-rank">{role}</span>}
                  </div>
                  <div className="id-name">
                    {p?.alias && <span className="id-alias">{p.alias}</span>}
                    <strong>{name}</strong>
                  </div>
                </div>
                <BadgeCode />
              </div>
            </div>
            <div className="id-rule">
              <span />
              <span />
            </div>
          </section>
          <CharacterRegistration {...screen} />
          {p && <Stats profile={p} onLayout={fitHome} />}
        </div>
        <div className="home-secondary">
          <div className="assignment-col">
            <section className="card home-duty">
              <div className="sectionhead">
                <h2>내 업무</h2>
              </div>
              {task && assignment ? (
                <AssignedDuty screen={screen} task={task} assignment={assignment} wide={wide} />
              ) : (
                <div className="duty-idle">
                  <div className={wide ? "idle-line" : undefined}>
                    <h3>{p ? "조사 중인 괴담이 없습니다" : "운영진 계정으로 접속 중입니다"}</h3>
                    {wide && (
                      <button className="btn secondary small" onClick={() => go("괴담")}>
                        업무 목록 보기 <Icon name="right" small />
                      </button>
                    )}
                  </div>
                  {data.tips.length > 0 && (
                    <div className="duty-tip">
                      <span>TIP.</span>
                      <p>{tip}</p>
                    </div>
                  )}
                </div>
              )}
            </section>
            <section className="card home-notice">
              <div className="sectionhead">
                <h2>{agency ? "업무 공지" : "사내 공지"}</h2>
                <button className="linkbtn notice-more" onClick={() => go("공지사항")}>
                  더보기 <Icon name="right" small />
                </button>
              </div>
              {notices.length === 0 && <p className="sub">등록된 공지가 없습니다.</p>}
              {notices.map((notice, i) => (
                <button className={i ? "listrow wide" : "listrow"} key={notice.id} onClick={() => go("공지사항", undefined, notice.id)}>
                  <div className="grow">
                    <div className="row" style={{ gap: 7 }}>
                      <span className={notice.category === "중요" ? "tag alert" : "tag"}>{notice.category}</span>
                      <span className="title">{notice.title}</span>
                    </div>
                  </div>
                </button>
              ))}
            </section>
            {split && p && <HomeInbox screen={screen} />}
            {p && (
              <button className="wallet home-wallet" onClick={() => go("포인트")}>
                <Icon name="wallet" />
                <span className="wallet-label">보유 포인트</span>
                <strong className="wallet-value mono">{money(p.points)}</strong>
                <span className="wallet-link">
                  거래 내역 <Icon name="right" small />
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Roster({ data, faction, go }: Screen) {
  const { wide } = useLayout();
  const [peer, select] = useState("");
  const { urls, error } = usePortraits(data.people.map((p) => p.id));
  const person = data.people.find((p) => p.id === peer);
  const rank = data.seats.find((s) => s.id === person?.slot);
  return (
    <>
      <div className="compact-pagehead">
        <h1>
          {wide ? "조직도" : (
            <button className="title-back" onClick={() => go("홈")}>
              <Icon name="left" />
              조직도
            </button>
          )}
        </h1>
        <span className="tiny">
          {faction === "company" ? "현장탐사팀" : "현무"} · {data.seats.reduce((n, s) => n + s.capacity, 0)}석
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      {!data.seats.length && <Empty label="등록된 조직이 없습니다." icon="group" />}
      <div className="roster-grid">
        {[...new Set(data.seats.map((s) => s.team))].map((team) => {
          const roles = data.seats.filter((s) => s.team === team);
          const total = roles.reduce((n, r) => n + r.capacity, 0);
          const people = data.people.filter((p) => roles.some((r) => r.id === p.slot));
          return (
            <section className="card org-card" key={team}>
              <div className="row between">
                <h2>{team}</h2>
                <span className="tiny mono">
                  {people.length}/{total}명
                </span>
              </div>
              <div className="org-progress">
                <i style={{ width: (100 * people.length) / total + "%" }} />
              </div>
              {roles.map((r) => {
                const members = people.filter((p) => p.slot === r.id);
                return (
                  <div className="org-level" key={r.id}>
                    <span className="org-rank">
                      {r.rank_name}
                      {r.rank_name === "과장" ? " (조장)" : ""}
                    </span>
                    <div className="org-members">
                      {Array.from({ length: r.capacity }, (_, i) =>
                        members[i] ? (
                          <button className="org-member" key={members[i].id} onClick={() => select(members[i].id)}
                            aria-haspopup="dialog" aria-label={members[i].name + (faction === "agency" ? " 요원정보 보기" : " 사원정보 보기")}>
                            <span className="avatar sm">
                              {urls[members[i].id] ? <img src={urls[members[i].id]} alt="" /> : members[i].name.slice(-2)}
                            </span>
                            <span>{members[i].name}</span>
                          </button>
                        ) : (
                          <div className="org-member vacant" key={i}>
                            <span className="org-blank">
                              <Icon name="user" small />
                            </span>
                            <span>공석</span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      {person && (
        <DirectoryDialog person={person} rank={rank} photo={urls[person.id]} agency={faction === "agency"} close={() => select("")} />
      )}
    </>
  );
}

function statusClass(status: string) {
  return status === "완료" ? "end" : status === "진행 중" ? "active" : "waiting";
}

export default function Runner(screen: Screen) {
  const { data, page, go, faction } = screen;
  const agency = faction === "agency";
  const { wide, split } = useLayout();
  const initial = page === "공지사항" ? screen.selection : undefined;
  const [selected, select] = useListSelection(split, initial);
  const [filter, choose] = useState("전체");

  const back = (title: string, showBack = !wide) => showBack ? (
    <h1>
      <button className="title-back" onClick={() => (selected ? select("") : go("홈"))}>
        <Icon name="left" />
        {title}
      </button>
    </h1>
  ) : <h1>{title}</h1>;
  const shop = agency ? "물자 보급소" : "사내 복지몰";
  const p = data.profile;
  const restricted = <Empty label="러너 캐릭터가 필요한 기능입니다." icon="lock" />;
  const records = <Records screen={screen} />;
  if (page === "캐릭터 등록") return <StaffCharacter screen={screen} />;
  if (page === "설정")
    return (
      <>
        <div className="compact-pagehead">{back("설정")}</div>
        <RunnerSettings screen={screen} />
      </>
    );
  if (page === "홈" || page === "프로필") return <Identity {...screen} />;
  if (page === "조직도") return <Roster {...screen} />;
  if (page === "공지사항") {
    const n = data.notices.find((row) => row.id === selected) ?? (split ? data.notices[0] : undefined);
    return (
      <>
        <div className="compact-pagehead">
          {back(agency ? "업무 공지" : "사내 공지", !wide || (!split && !!n))}
        </div>
        {(split || !n) && (
          <section className="card noticelist">
            {data.notices.length ? (
              data.notices.map((row) => (
                <button className={"listrow notice-row" + (row === n ? " chosen" : "")} key={row.id}
                  aria-pressed={row === n} onClick={() => select(row.id)}>
                  <span className={row.category === "중요" ? "tag alert" : "tag"}>{row.category}</span>
                  <span className="notice-list-title" title={row.title}>{row.title}</span>
                  <span className="notice-list-meta">
                    <span>{date(row.date)}</span>
                    <span>관리진</span>
                  </span>
                </button>
              ))
            ) : (
              <Empty label="등록된 공지가 없습니다." icon="notice" />
            )}
          </section>
        )}
        {n && (
          <article className="card notice-detail" key={n.id}>
            <span className={n.category === "중요" ? "tag alert" : "tag"}>{n.category}</span>
            <h1>{n.title}</h1>
            <p className="sub">관리진 · {date(n.date)}</p>
            <div className="divider" />
            <p className="message-body">{n.body}</p>
          </article>
        )}
      </>
    );
  }
  if (page === "일정") {
    const now = new Date(),
      y = now.getFullYear(),
      m = now.getMonth();
    return (
      <>
        <div className="compact-pagehead">
          {back("일정")}
          <span className="tiny">
            {y}.{String(m + 1).padStart(2, "0")}
          </span>
        </div>
        <section className="card calendar-card">
          <h2>
            {y}년 {m + 1}월
          </h2>
          <div className="calendar-grid">
            {Array.from("일월화수목금토").map((s) => (
              <span className="tiny" key={s}>
                {s}
              </span>
            ))}
            {Array.from({ length: new Date(y, m, 1).getDay() }, (_, i) => (
              <span key={"blank" + i} />
            ))}
            {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => (
              <span key={i} className={now.getDate() === i + 1 ? "calendar-today" : ""}>
                {i + 1}
              </span>
            ))}
          </div>
        </section>
        <section className="card">
          {data.calendar.length ? (
            <>
              <h2>등록된 일정</h2>
              <div className="calendar-event-list">
                {data.calendar.map((e) => (
                  <div key={e.id}>
                    <b>{e.title}</b>
                    <p className="tiny">{e.date}</p>
                    <p className="sub">{e.body}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Empty label="등록된 일정이 없습니다" icon="calendar" />
          )}
        </section>
      </>
    );
  }
  if (page === "괴담") {
    const joint = filter === "전체" && !data.tasks.some((t) => t.joint) && (
      <section className="card work-joint">
        <div className="row between">
          <h2>공동 탐사</h2>
          <span className="work-reference">추후 공개</span>
        </div>
        <p className="sub">양 진영 공동 탐사 · 운영진 초대 방식</p>
      </section>
    );
    const rows = data.tasks.filter((t) => filter === "전체" || filter === t.status);
    return (
      <>
        <div className="compact-pagehead">
          <div className="grade-headline">
            <h1>업무</h1>
            <GradeHelp grades={data.grades} />
          </div>
        </div>
        <div className="task-filter">
          <div className="tabs">
            {["전체", "모집 중", "진행 중", "완료"].map((s) => (
              <button key={s} className={filter === s ? "tab active" : "tab"} onClick={() => choose(s)} aria-pressed={s === filter}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="work-directory">
          {rows.length ? (
            rows.map((t) => (
              <article className="card work-entry" key={t.id}>
                <div className={"work-statebar " + statusClass(t.status)}>
                  <span className="work-reference">{t.code}</span>
                  <span className="work-state">{t.status}</span>
                </div>
                <div className="work-copy">
                  <h2>{t.title}</h2>
                  <p>{t.body}</p>
                </div>
                <div className="work-foot">
                  <span className="work-hint">모집 {t.capacity}명</span>
                  <button className="btn secondary" onClick={() => go("매뉴얼", undefined, t.id)}>
                    매뉴얼
                  </button>
                </div>
              </article>
            ))
          ) : (
            <Empty label="해당 업무가 없습니다." icon="tasks" />
          )}
          {!wide && joint}
        </div>
        {wide && joint}
      </>
    );
  }
  if (page === "매뉴얼") return <Manual screen={screen} />;
  if (page === "상품") return records;
  if (page === "DM")
    return p ? (
      records
    ) : (
      <>
        <div className="compact-pagehead dm-pagehead">
          <h1>DM</h1>
        </div>
        <div className="dm-shell">
          <section className="card dm-list">
            <div className="dm-listhead">
              <h2 className="grow">다이렉트 메시지</h2>
            </div>
            {restricted}
          </section>
          <section className="card dm-panel dm-thread-placeholder dm-empty">
            <Empty label="대화를 선택하세요." icon="dm" />
          </section>
        </div>
      </>
    );
  if (page === "보유 물품")
    return p ? records : (
      <>
        <div className="compact-pagehead inventory-pagehead">
          {back(page)}
          <button className="btn secondary inventory-shop-btn" onClick={() => go("상품")}>
            {shop}
          </button>
        </div>
        {restricted}
      </>
    );
  if (page === "포인트")
    return (
      <div className="points-view">
        <div className="points-head">
          <button className="points-back" aria-label="뒤로" onClick={() => history.back()}>
            <Icon name="left" />
          </button>
          <h1>포인트 내역</h1>
        </div>
        {p ? (
          <>
            <section className="points-summary">
              <span className="points-summary-top">
                <Icon name="wallet" />
                보유 포인트
              </span>
              <strong className="points-total mono">{money(p.points)}</strong>
              <div className="points-summary-bottom">나의 포인트 사용 및 수령 내역</div>
            </section>
            <div className="points-section-title">
              <h2>거래 내역</h2>
            </div>
            <div className="points-filters">
              {["전체", "획득", "지출", "거래"].map((t) => (
                <button className="points-filter" key={t} aria-pressed={t === filter} onClick={() => choose(t)}>
                  {t}
                </button>
              ))}
            </div>
            <div className="points-ledger">
              <div className="points-empty">공개된 거래 내역이 없습니다.</div>
            </div>
          </>
        ) : (
          restricted
        )}
      </div>
    );
  return p ? records : restricted;
}
