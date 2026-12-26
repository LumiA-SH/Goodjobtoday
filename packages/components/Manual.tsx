import { createElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLayout, useListSelection } from "../hooks";
import { Icon } from "./Icon";
import type { Screen, Task } from "./portal";
import "./manual.css";

export type ManualVersion = {
  version: number;
  author: string;
  registeredAt: string;
  content: {
    overview: string;
    entry: string;
    guide: { title: string; body: string; open?: boolean }[];
    notes?: string;
  };
};

function Redacted({ children }: { children: ReactNode }) {
  const [revealed, reveal] = useState(false);
  return (
    <button type="button" data-redacted="true" data-revealed={revealed} aria-pressed={revealed}
      aria-label={revealed ? undefined : "검열된 내용 보기"} onClick={() => reveal(!revealed)}>
      {children}
    </button>
  );
}

const allowed = new Set("p div b strong i em u s strike ul ol li h2 h3 h4 span font table thead tbody tr td th blockquote".split(" "));
const excluded = new Set(["script", "style", "iframe", "object", "embed", "svg", "math"]);

function renderNode(node: Node, key: number, masked = false): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof HTMLElement)) return null;
  const tag = node.localName;
  if (excluded.has(tag)) return null;
  if (tag === "br") return <br key={key} />;
  if (tag === "img") {
    const src = node.getAttribute("src") ?? "";
    if (!/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src)) return null;
    return <img key={key} src={src} alt="첨부 이미지" />;
  }

  const redacted = !masked && tag === "span" && node.dataset.redacted === "true";
  const children = Array.from(node.childNodes, (child, i) => renderNode(child, i, masked || redacted));
  if (redacted) return <Redacted key={key}>{children}</Redacted>;
  if (!allowed.has(tag)) return children;
  const color = node.style.color || node.getAttribute("color");
  const style = color && CSS.supports("color", color) ? { color } : undefined;
  return createElement(tag, { key, style }, children);
}

function ManualText({ html }: { html: string }) {
  return useMemo(() => {
    if (typeof document === "undefined") return html;
    // 비활성 템플릿에서 구문만 읽고 허용한 요소와 속성으로 새 React 트리를 만든다.
    const source = document.createElement("template");
    source.innerHTML = html;
    return Array.from(source.content.childNodes, (node, i) => renderNode(node, i));
  }, [html]);
}

function Reader({ task }: { task: Task }) {
  const [number, choose] = useState<number>();
  const reader = useRef<HTMLElement>(null);
  const versions = [...(task.manualVersions ?? [])].sort((a, b) => b.version - a.version);
  const latest = versions[0];
  const version = versions.find((v) => v.version === number) ?? latest;
  const content = version?.content;

  useEffect(() => {
    reader.current?.scrollTo(0, 0);
  }, [version?.version]);

  return (
    <article className="card recordView" ref={reader}>
      <header>
        <div>
          <small className="mono">{task.code}</small>
          <h2>{task.title}</h2>
        </div>
        {version && (
          <div className="docActions">
            <select aria-label="문서 버전" value={version.version} onChange={(e) => choose(Number(e.target.value))}>
              {versions.map((v) => (
                <option key={v.version} value={v.version}>Ver. {v.version}{v === latest && " (최신)"}</option>
              ))}
            </select>
            {version !== latest && <button className="btn secondary small" onClick={() => choose(undefined)}>최신 버전</button>}
          </div>
        )}
      </header>
      {content ? (
        <div key={version.version}>
          <div className="byline">{version.author} · {version.registeredAt}</div>
          <h3>개요</h3>
          <ManualText html={content.overview} />
          <h3>진입 프로토콜</h3>
          <ManualText html={content.entry} />
          <h3>탐사 및 대응 가이드</h3>
          {content.guide.map((item, index) => (
            <details key={index} open={item.open}>
              <summary>{item.title}</summary>
              <ManualText html={item.body} />
            </details>
          ))}
          {content.notes && (
            <>
              <h3>특이사항</h3>
              <ManualText html={content.notes} />
            </>
          )}
        </div>
      ) : (
        <div className="empty" role="status">
          <Icon name="tasks" />
          <b>아직 작성된 매뉴얼이 없습니다.</b>
          <p className="sub">탐사 완료 이력이 있는 러너만 작성할 수 있습니다.</p>
        </div>
      )}
    </article>
  );
}

export function Manual({ screen }: { screen: Screen }) {
  const { data, faction, selection } = screen;
  const { split } = useLayout();
  const [search, query] = useState("");
  const [selected, select] = useListSelection(split, selection);
  const currentRow = useRef<HTMLButtonElement>(null);
  const title = faction === "agency" ? "재난 관리 매뉴얼" : "어둠 관리 매뉴얼";
  const term = search.trim().toLowerCase();
  const rows = data.tasks.filter((t) => (t.code + " " + t.title).toLowerCase().includes(term));
  const task = rows.find((row) => row.id === selected) ?? (split ? rows[0] : undefined);
  const onlyReader = !split && !!task;

  useEffect(() => {
    if (split && task && selected !== task.id) select(task.id);
  }, [select, selected, split, task]);

  useEffect(() => {
    if (split && task) currentRow.current?.scrollIntoView({ block: "nearest" });
  }, [split, task?.id]);

  return (
    <>
      <div className="compact-pagehead">
        {onlyReader ? (
          <button className="reader-back" aria-label={title + " 목록으로 돌아가기"} onClick={() => select("")}>
            <Icon name="left" small />
            <span>{title}</span>
          </button>
        ) : <h1>{title}</h1>}
      </div>
      {!onlyReader && (
        <div className="records">
          <div className="manual-board-search">
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
            <input type="search" aria-label="매뉴얼 검색" placeholder="식별 코드 또는 괴담명 검색" value={search} onChange={(e) => query(e.target.value)} />
          </div>
          <section className="card manual-board">
            <div className="manual-board-head">
              <span>괴담명</span>
              <span>문서 상태</span>
            </div>
            {rows.map((row) => {
              const grade = data.grades.find((g) => g.id === row.grade);
              const latest = row.manualVersions?.reduce((max, v) => Math.max(max, v.version), 0);
              return (
                <button className="manual-board-row" key={row.id} ref={row === task ? currentRow : null}
                  aria-pressed={row === task} onClick={() => select(row.id)}>
                  <span className="manual-board-name">
                    {grade && <span className="grade-badge" style={{ backgroundColor: grade.color, color: grade.ink }}>{grade.name}</span>}
                    <span className="grow">
                      <strong>{row.title}</strong>
                      <small>{row.code}</small>
                    </span>
                  </span>
                  <span className="manual-board-status">{latest ? "Ver. " + latest : "미작성"}</span>
                </button>
              );
            })}
            {!rows.length && <p className="manual-board-empty" role="status">해당 매뉴얼이 없습니다.</p>}
          </section>
        </div>
      )}
      {task ? <Reader key={task.id} task={task} /> : split && (
        <article className="card recordView">
          <div className="empty">
            <Icon name="tasks" />
            <b>검색 결과가 없습니다.</b>
            <p className="sub">검색어를 확인해 주세요.</p>
          </div>
        </article>
      )}
    </>
  );
}
