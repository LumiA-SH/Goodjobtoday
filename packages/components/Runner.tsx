import { PortraitActions, usePortraits } from "./Portrait";
import type { Person, Seat } from "../types";
import { GradeHelp } from "./GradeHelp";
import { StaffCharacter } from "./CharacterFields";
import { Fragment, useState, useEffect, useRef } from "react";
import { brand, money, date, type Member, type Screen } from "./portal";
import { Icon } from "./Icon";
import { subscribe } from "../services";
import { message } from "../utils";
import { Records } from "./Records";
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
function Stats({ profile, always = false }: { profile: Member; always?: boolean }) {
  const [show, toggle] = useState(always);
  useEffect(() => {
    if (always) return;
    fitHome();
    window.addEventListener("resize", fitHome);
    return () => window.removeEventListener("resize", fitHome);
  }, [always, show, profile]);
  const rate = profile.pollution;
  const bar = (
    <span className="row contamination-line">
      <span className="contamination-track grow" role="progressbar" aria-label="오염도" aria-valuenow={rate}>
        <span className="contamination-fill" style={{ width: rate + "%" }} />
      </span>
      <strong className="contamination-number mono">{rate}%</strong>
    </span>
  );
  const labels = ["STR 힘", "DEX 민첩", "CON 체력", "INT 지능", "SPI 정신"];
  const pt = (i: number, r: number) => [
    160 + Math.sin((i * 2 * Math.PI) / 5) * r,
    117 - Math.cos((i * 2 * Math.PI) / 5) * r,
  ];
  const points = profile.stats.map((v, i) => pt(i, 90 * Math.min(1, v / profile.maximum)));
  return (
    <section
      className={
        "card stats-panel " + (show ? "stats-expanded" : "stats-summary") + (always ? " profile-stats" : " home-stats")
      }
    >
      {always ? (
        <>
          <div className="sectionhead profile-stats-heading">
            <h2>능력치 및 오염도</h2>
          </div>
          <div className="contamination-head">
            <span className="stat-label">오염도</span>
          </div>
          {bar}
        </>
      ) : (
        <button className="stats-trigger" aria-expanded={show} onClick={() => toggle(!show)}>
          <span className="row between contamination-head">
            <span className="stat-label">오염도</span>
            <span className="stats-trigger-label">
              능력치 <Icon name={show ? "up" : "down"} small />
            </span>
          </span>
          {bar}
        </button>
      )}
      {show && (
        <div className="stat-detail">
          {always && <div className="stat-detail-title">능력치</div>}
          <div className="radar-wrap">
            <svg viewBox="0 0 320 246" role="img" aria-label="직급별 최대치 대비 현재 능력치">
              {[18, 36, 54, 72, 90].map((r) => (
                <polygon
                  key={r}
                  points={labels.map((_, i) => pt(i, r).join(",")).join(" ")}
                  fill="none"
                  stroke="#ded9e2"
                />
              ))}
              {labels.map((l, i) => (
                <line key={l} x1="160" y1="117" x2={pt(i, 90)[0]} y2={pt(i, 90)[1]} stroke="#ded9e2" />
              ))}
              <polygon
                points={points.map((p) => p.join(",")).join(" ")}
                fill="#775780"
                fillOpacity=".22"
                stroke="#67486f"
                strokeWidth="2"
              />
              {labels.map((l, i) => {
                const [x, y] = pt(i, 117);
                return (
                  <Fragment key={l}>
                    <circle cx={points[i][0]} cy={points[i][1]} r="3" fill="#67486f" />
                    <text
                      x={x}
                      y={Math.max(12, y + 8)}
                      textAnchor="middle"
                      fontSize="11"
                      fill="#49384f"
                      fontWeight="700"
                    >
                      {l}
                    </text>
                    <text x={x} y={Math.max(25, y + 21)} textAnchor="middle" fontSize="10" fill="#777078">
                      {profile.stats[i]}/{profile.maximum}
                    </text>
                  </Fragment>
                );
              })}
            </svg>
          </div>
        </div>
      )}
    </section>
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
  if (top <= 0 || main?.querySelector(".stats-expanded, .duty-assigned")) return;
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

function Identity(screen: Screen) {
  const { data, account, faction, page, go, logout } = screen;
  const p = data.profile;
  const agency = faction === "agency";
  const photos = usePortraits(p ? [account.id] : []);
  const photo = p && photos.urls[account.id];
  const [error, fail] = useState("");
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
  const notice = data.notices[0];
  const createCharacter =
    account.staff && !account.site && !p ? (
      <button className="btn full" onClick={() => go("캐릭터 등록")}>
        캐릭터 등록
      </button>
    ) : null;
  if (page === "프로필")
    return (
      <>
        <div className="compact-pagehead">
          <h1>{agency ? "요원정보" : "사원정보"}</h1>
          <span className="tiny">{agency ? "PERSONNEL RECORD" : "EMPLOYEE RECORD"}</span>
        </div>
        <div className="profile-record-layout">
          <section className="card profile-hero">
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
            </div>
            <div className="profile-scroll-cue">
              <Icon name="down" small />
            </div>
          </section>
          {p && (
            <>
              <PortraitActions id={account.id} photos={photos} />
              <Stats profile={p} always />
              <button
                className="card employee-record profile-points point-profile-trigger"
                onClick={() => go("포인트")}
              >
                <div className="profile-points-main">
                  <h2>보유 포인트</h2>
                  <strong className="mono">{money(p.points)}</strong>
                </div>
                <span className="profile-points-foot">
                  내역 보기 <Icon name="right" small />
                </span>
              </button>
              <section className="card">
                <div className="sectionhead">
                  <h2>괴담 조사 이력</h2>
                  <button className="history-all-link" onClick={() => go("탐사 이력")}>
                    전체 보기 <Icon name="right" small />
                  </button>
                </div>
              </section>
              <section className="card">
                <div className="sectionhead">
                  <h2>보유 물품</h2>
                </div>
                <button className="btn secondary full" onClick={() => go("보유 물품")}>
                  보유 목록 확인
                </button>
              </section>
            </>
          )}
          <section className="card">
            <div className="sectionhead">
              <h2>계정</h2>
            </div>
            {createCharacter}
            {p && (
              <button
                className="btn secondary full"
                onClick={() =>
                  subscribe(faction)
                    .then(() => fail("알림을 신청했습니다."))
                    .catch((e) => fail(message(e)))
                }
              >
                푸시 알림 신청
              </button>
            )}
            {error && <p role="status">{error}</p>}
            <button className="btn secondary full logout-row" onClick={logout}>
              <Icon name="logout" small /> 로그아웃
            </button>
          </section>
        </div>
      </>
    );
  return (
    <>
      <div className="compact-pagehead home-greeting">
        <h1>{greeting}</h1>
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
          {createCharacter}
          {p && <Stats profile={p} />}
        </div>
        <div className="home-secondary">
          <section className="card home-duty">
            <div className="sectionhead">
              <h2>내 업무</h2>
            </div>
            <div className="duty-idle">
              <h3>{p ? "조사 중인 괴담이 없습니다" : "운영진 계정으로 접속 중입니다"}</h3>
              {data.tips.length > 0 && (
                <div className="duty-tip">
                  <span>TIP.</span>
                  <p>{tip}</p>
                </div>
              )}
            </div>
          </section>
          <section className="card home-notice">
            <div className="sectionhead">
              <h2>{agency ? "업무 공지" : "사내 공지"}</h2>
              <button className="linkbtn notice-more" onClick={() => go("공지사항")}>
                더보기 <Icon name="right" small />
              </button>
            </div>
            <button className="listrow" onClick={() => go("공지사항")}>
              <div className="grow">
                <div className="row" style={{ gap: 7 }}>
                  {notice && <span className={notice.category === "중요" ? "tag alert" : "tag"}>{notice.category}</span>}
                  <span className="title">{notice?.title ?? "등록된 공지가 없습니다."}</span>
                </div>
              </div>
            </button>
          </section>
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
    </>
  );
}

function DirectoryDialog({ person, rank, photo, agency, close }: {
  person: Person;
  rank?: Seat;
  photo?: string;
  agency: boolean;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {
      document.body.style.overflow = overflow;
      node.close();
    };
  }, []);

  const fields = [
    ["이름", person.name],
    ["직급", rank?.rank_name ?? "미배정"],
    ["소속", rank?.team ?? "무소속"],
    [agency ? "요원번호" : "사원번호", person.number || "—"],
  ];
  if (person.alias?.trim()) fields.push([agency ? "요원명" : "동물 가면", person.alias]);

  return (
    <dialog ref={dialog} className="overlay directory-overlay" aria-labelledby="directory-title" onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
      <section className="dialog peer-dialog">
        <div className="handle" />
        <div className="row between peer-head">
          <div>
            <span className="eyebrow">EMPLOYEE DIRECTORY</span>
            <h2 id="directory-title">{agency ? "요원정보" : "사원정보"}</h2>
          </div>
          <button type="button" className="iconbtn" aria-label="닫기" onClick={() => dialog.current?.close()}>
            <Icon name="close" small />
          </button>
        </div>
        <div className="peer-id">
          <div className="peer-portrait">
            {photo && photo !== failed ? (
              <img src={photo} alt={person.name + " 인장"} onError={() => setFailed(photo)} />
            ) : (
              <div className="portrait-placeholder tone-0">
                <svg viewBox="0 0 100 130" aria-hidden="true">
                  <circle cx="50" cy="41" r="22" fill="currentColor" opacity=".42" />
                  <path d="M11 117V105a39 39 0 0 1 78 0v12z" fill="currentColor" opacity=".42" />
                </svg>
                <span>인장 미등록</span>
              </div>
            )}
          </div>
          <table className="peer-table">
            <tbody>
              {fields.map(([label, text]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </dialog>
  );
}

function Roster({ data, faction, go }: Screen) {
  const [peer, select] = useState("");
  const { urls, error } = usePortraits(data.people.map((p) => p.id));
  const person = data.people.find((p) => p.id === peer);
  const rank = data.seats.find((s) => s.id === person?.slot);
  return (
    <>
      <div className="compact-pagehead">
        <h1>
          <button className="title-back" onClick={() => go("홈")}>
            <Icon name="left" />
            조직도
          </button>
        </h1>
        <span className="tiny">
          {faction === "company" ? "현장탐사팀" : "현무"} · {data.seats.reduce((n, s) => n + s.capacity, 0)}석
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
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

export default function Runner(screen: Screen) {
  const { data, page, go, faction } = screen;
  const agency = faction === "agency";
  const [selected, select] = useState("");
  const [filter, choose] = useState("전체");
  const [search, query] = useState("");

  const back = (title: string) => (
    <h1>
      <button className="title-back" onClick={() => (selected ? select("") : go("홈"))}>
        <Icon name="left" />
        {title}
      </button>
    </h1>
  );
  const shop = agency ? "물자 보급소" : "사내 복지몰";
  const task = data.tasks.find((t) => t.id === selected);
  const p = data.profile;
  const restricted = <Empty label="러너 캐릭터가 필요한 기능입니다." icon="lock" />;
  const records = <Records screen={screen} />;
  if (page === "캐릭터 등록") return <StaffCharacter screen={screen} />;
  if (page === "홈" || page === "프로필") return <Identity {...screen} />;
  if (page === "조직도") return <Roster {...screen} />;
  if (page === "공지사항") {
    const n = data.notices.find((n) => n.id === selected);
    return (
      <>
        <div className="compact-pagehead">{back(agency ? "업무 공지" : "사내 공지")}</div>
        {n ? (
          <article className="card notice-detail">
            <span className="tag">{n.category}</span>
            <h1>{n.title}</h1>
            <p className="sub">{date(n.date)}</p>
            <div className="divider" />
            <p className="message-body">{n.body}</p>
          </article>
        ) : (
          <section className="card noticelist">
            {data.notices.length ? (
              data.notices.map((n) => (
                <button className="listrow notice-row" key={n.id} onClick={() => select(n.id)}>
                  <span className="tag">{n.category}</span>
                  <span className="notice-list-title">{n.title}</span>
                  <span className="notice-list-meta">{date(n.date)}</span>
                </button>
              ))
            ) : (
              <Empty label="등록된 공지가 없습니다." icon="notice" />
            )}
          </section>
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
              <button
                key={s}
                className={"tab " + (filter === s ? "active" : "")}
                onClick={() => choose(s)}
                aria-pressed={s === filter}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="work-directory">
          {rows.length ? (
            rows.map((t) => (
              <article className="card work-entry" key={t.id}>
                <div
                  className={
                    "work-statebar " + (t.status === "완료" ? "end" : t.status === "진행 중" ? "active" : "waiting")
                  }
                >
                  <span className="work-reference">{t.code}</span>
                  <span className="work-state">{t.status}</span>
                </div>
                <div className="work-copy">
                  <h2>{t.title}</h2>
                  <p>{t.body}</p>
                </div>
                <div className="work-foot">
                  <span className="work-hint">모집 {t.capacity}명</span>
                  <button className="btn secondary" onClick={() => go("매뉴얼")}>
                    매뉴얼
                  </button>
                </div>
              </article>
            ))
          ) : (
            <Empty label="해당 업무가 없습니다." icon="tasks" />
          )}
          {filter === "전체" && !data.tasks.some((t) => t.joint) && (
            <section className="card work-joint">
              <div className="row between">
                <h2>공동 탐사</h2>
                <span className="work-reference">추후 공개</span>
              </div>
              <p className="sub">양 진영 공동 탐사 · 운영진 초대 방식</p>
            </section>
          )}
        </div>
      </>
    );
  }
  if (page === "매뉴얼") {
    const rows = data.tasks.filter((t) => (t.code + " " + t.title).toLowerCase().includes(search.trim().toLowerCase()));
    return (
      <>
        <div className="compact-pagehead">{back(agency ? "재난 관리 매뉴얼" : "어둠 관리 매뉴얼")}</div>
        {task ? (
          <section className="card">
            <h2>{task.title}</h2>
            <p>{task.code}</p>
          </section>
        ) : (
          <>
            <div className="manual-board-search">
              <svg className="icon" viewBox="0 0 24 24">
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                type="search"
                placeholder="식별 코드 또는 괴담명 검색"
                value={search}
                onChange={(e) => query(e.target.value)}
              />
            </div>
            <section className="card manual-board">
              <div className="manual-board-head">
                <span>괴담명</span>
                <span>문서 상태</span>
              </div>
              {rows.length ? (
                rows.map((t) => (
                  <button className="manual-board-row" key={t.id} onClick={() => select(t.id)}>
                    <span className="manual-board-name">
                      <span className="grow">
                        <strong>{t.title}</strong>
                        <small>{t.code}</small>
                      </span>
                    </span>
                    <Icon name="right" />
                  </button>
                ))
              ) : (
                <Empty label="해당 매뉴얼이 없습니다." icon="tasks" />
              )}
            </section>
          </>
        )}
      </>
    );
  }
  if (page === "상품") {
    const product = data.products.find((p) => p.id === selected);
    const rows = data.products.filter((p) => filter === "전체" || p.category === filter);
    return (
      <>
        <div className="compact-pagehead shop-pagehead">
          {product ? back(shop) : <h1>{shop}</h1>}
          <div className="shop-inline-balance">
            <span>보유 포인트</span>
            <strong className="mono">{money(p?.points)}</strong>
          </div>
        </div>
        {product ? (
          <article className="card">
            <h2>{product.title}</h2>
            {product.options.map((o) => (
              <div key={o.id}>
                <h3>{o.name}</h3>
                <p>{o.body}</p>
                <strong className="price mono">{money(o.price)}</strong>
              </div>
            ))}
          </article>
        ) : (
          <>
            <div className="shop-categories">
              {[
                ["전체", "전체"],
                ["consumable", "소모"],
                ["equipment", "장비"],
                ["misc", "기타"],
              ].map(([id, label]) => (
                <button className="category-btn" key={id} onClick={() => choose(id)} aria-pressed={filter === id}>
                  {label}
                </button>
              ))}
            </div>
            {rows.length ? (
              <div className="itemgrid">
                {rows.map((item) => (
                  <button
                    className="card product product-v4 product-v5 product-v6"
                    key={item.id}
                    onClick={() => select(item.id)}
                  >
                    <div className="product-art">
                      <Icon name="box" />
                    </div>
                    <div className="productbody">
                      <h3>{item.title}</h3>
                      <div className="product-footer">
                        <span className="product-price-slot">
                          <strong className="price mono">{money(item.options[0]?.price)}</strong>
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <Empty label="등록된 상품이 없습니다." icon="shop" />
            )}
          </>
        )}
      </>
    );
  }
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
    return (
      <>
        <div className="compact-pagehead inventory-pagehead">
          {back(page)}
          <button className="btn secondary inventory-shop-btn" onClick={() => go("상품")}>
            {shop}
          </button>
        </div>
        {p ? records : restricted}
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
