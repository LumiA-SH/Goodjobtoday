import { Fragment, useEffect, useState } from "react";
import type { Person, Seat } from "../types";
import { database, value } from "../services";
import { message } from "../utils";

type EventRow = {
  id: string;
  at: string;
  actor: string | null;
  action: string;
  kind: string;
  before: string | null;
  after: string | null;
};
type Info = {
  login: string;
  joined: string;
  last: string | null;
  status: string;
  invite: string | null;
  reset: boolean;
  warnings: number;
  events: EventRow[];
};

export function AliasField({ person, reload }: { person: Person; reload: () => void }) {
  const agency = person.site === "agency";
  const [draft, edit] = useState(person.alias ?? "");
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  async function save() {
    lock(true);
    report("");
    try {
      await value(database().rpc("save_character_alias", {
        p_account: person.id, p_previous: person.alias, p_alias: draft.trim(),
      }));
      reload();
    } catch (e) {
      report(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div className="field">
      <label htmlFor="character-alias">{agency ? "요원명" : "동물 가면"}</label>
      <div className="alias-edit">
        <input id="character-alias" value={draft} required={agency} disabled={busy} onChange={(e) => edit(e.target.value)} />
        {draft.trim() !== (person.alias ?? "") && (
          <button type="button" className="btn primary" disabled={busy || (agency && !draft.trim())} onClick={save}>
            저장
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

function stamp(at: string) {
  return new Date(at).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 16).replaceAll("-", ".");
}

const categories: Record<string, string> = {
  account: "계정", permission: "계정", exploration: "탐사", shop: "상품", item: "아이템",
  transfer: "송금", manual: "매뉴얼", character: "데이터 수정", warning: "경고",
};
const actions: Record<string, string> = {
  signup: "회원가입", register_staff_character: "캐릭터 등록", edit_alias: "데이터 수정",
  grant_staff: "운영진 권한 부여", revoke_staff: "운영진 권한 회수", purchase: "상품 구매",
  use_item: "아이템 사용", finish_exploration: "탐사 종료", create_manual: "매뉴얼 등록", update_manual: "매뉴얼 수정",
};

export function Activity({ info, agency }: { info: Info; agency: boolean }) {
  const [filter, choose] = useState("");
  const rows = info.events.map((e) => ({
    ...e, kind: categories[e.kind] ?? e.kind, actionLabel: actions[e.action] ?? e.action, time: stamp(e.at),
  }));
  const visible = rows.filter((r) => !filter || r.kind === filter);
  const kinds = new Set([...Object.values(categories), ...rows.map((r) => r.kind)]);
  const metrics = ["탐사 종료", "상품 구매", "아이템 사용", "매뉴얼 등록·수정", "데이터 수정", "경고"];
  return (
    <>
      <div className="ops-metrics">
        {metrics.map((label) => {
          const count = label === "경고" ? info.warnings : rows.filter((r) =>
            label === "매뉴얼 등록·수정" ? ["매뉴얼 등록", "매뉴얼 수정"].includes(r.actionLabel) : label === r.actionLabel
          ).length;
          return (
            <div key={label} className="metric">
              <span>{label}</span>
              <strong>{count}<small> 회</small></strong>
            </div>
          );
        })}
      </div>
      <section className="panel">
        <div className="panelhead">
          <h2>활동 이력</h2>
          <div className="ops-filter">
            <select aria-label="작업 유형" value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">전체 유형</option>
              {[...kinds].map((kind) => <option key={kind}>{kind}</option>)}
            </select>
          </div>
        </div>
        <p className="sub">기록된 활동을 기준으로 집계합니다.</p>
        <div className="ops-logs">
          {!visible.length && <p className="empty">조건에 맞는 기록이 없습니다.</p>}
          {visible.map((r, i) => (
            <Fragment key={r.id}>
              {r.time.slice(0, 10) !== visible[i - 1]?.time.slice(0, 10) && (
                <div className="ops-log-date">{r.time.slice(0, 10)}.</div>
              )}
              <div className="ops-log-row">
                <time>{r.time.slice(11)}</time>
                <div className="grow">
                  <div className="row between">
                    <strong>{r.actionLabel}</strong>
                    <span className="sub">{r.kind}</span>
                  </div>
                  {r.actor && <p className="sub">처리자 {r.actor}</p>}
                  {r.action === "edit_alias" && (
                    <>
                      <p className="ops-log-detail">{agency ? "요원명" : "동물 가면"}</p>
                      <p className="sub ops-log-change">{r.before || "—"} → {r.after || "—"}</p>
                    </>
                  )}
                </div>
              </div>
            </Fragment>
          ))}
        </div>
      </section>
    </>
  );
}

export function AccountPanel({ info }: { info: Info }) {
  const fields = [
    ["로그인 ID", info.login], ["가입일", stamp(info.joined)], ["최근 접속", info.last ? stamp(info.last) : "기록 없음"],
    ["계정 상태", info.status === "active" ? "정상" : info.status], ["가입 코드", info.invite ?? "없음"],
  ];
  if (info.reset) fields.push(["비밀번호 변경", "다음 로그인 시 변경 필요"]);
  return (
    <section className="panel">
      <div className="panelhead"><h2>계정 정보</h2></div>
      <dl className="ops-def">
        {fields.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      <div className="ops-account-actions">
        <button className="btn" disabled title="아직 지원하지 않습니다">비밀번호 초기화</button>
        <button className="btn danger" disabled title="아직 지원하지 않습니다">계정 삭제</button>
      </div>
    </section>
  );
}

type Props = { person: Person; role?: Seat; photo?: string; tab: string };
export function CharacterAccount({ person, role, photo, tab }: Props) {
  const [info, set] = useState<Info>();
  const [error, report] = useState("");
  useEffect(() => {
    let active = true;
    value<Info | null>(database().rpc("cms_character_info", { p_account: person.id }))
      .then((result) => {
        if (!result) throw new Error("계정을 찾을 수 없습니다.");
        if (active) set(result);
      })
      .catch((e) => { if (active) report(message(e)); });
    return () => { active = false; };
  }, [person.id]);
  if (error) return <p role="alert">{error}</p>;
  if (!info) return <p className="empty">불러오는 중…</p>;
  return (
    <>
      <section className="panel ops-account-head">
        <div className="char-avatar">{photo ? <img src={photo} alt="" /> : person.name.slice(-2)}</div>
        <div className="grow">
          <h2>{person.name}</h2>
          <p className="sub">{role ? role.team + " " + role.rank_name : "무소속"} · {person.number || "—"}</p>
          <p className="sub ops-meta">{role ? "정상" : "무소속"}</p>
        </div>
      </section>
      {tab === "계정 정보" ? <AccountPanel info={info} /> : <Activity info={info} agency={person.site === "agency"} />}
    </>
  );
}
