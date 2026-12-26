import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import type { Condition, Member } from "./portal";
import "./stats.css";

const labels = ["STR 힘", "DEX 민첩", "CON 체력", "INT 지능", "SPI 정신"];

function point(index: number, radius: number) {
  const angle = (index * 2 * Math.PI) / labels.length;
  return [160 + Math.sin(angle) * radius, 117 - Math.cos(angle) * radius];
}

function polygon(points: number[][]) {
  return points.map((p) => p.join(",")).join(" ");
}

function Radar({ profile }: { profile: Member }) {
  const { stats, baseStats, maximum } = profile;
  const coordinates = (value: number, index: number) => point(index, 90 * Math.max(0, Math.min(1, value / maximum)));
  const current = stats.map(coordinates);
  const description = labels.map((label, i) => label + " " + stats[i] + "/" + maximum).join(", ");
  return (
    <div className="radar-wrap">
      <svg viewBox="0 -6 320 258" role="img" aria-label={"5개 능력치, " + description}>
        <title>직급별 최대치 대비 현재 능력치</title>
        {[18, 36, 54, 72, 90].map((r) => (
          <polygon key={r} points={polygon(labels.map((_, i) => point(i, r)))} fill="none" stroke="#ded9e2" />
        ))}
        {labels.map((label, i) => {
          const [x, y] = point(i, 90);
          return <line key={label} x1="160" y1="117" x2={x} y2={y} stroke="#ded9e2" />;
        })}
        {baseStats && (
          <polygon points={polygon(baseStats.map(coordinates))} fill="none" stroke="#98839f" strokeDasharray="4 3" strokeWidth="1.6" />
        )}
        <polygon points={polygon(current)} fill="#775780" fillOpacity=".22" stroke="#67486f" strokeWidth="2" />
        {labels.map((label, i) => {
          const [x, y] = point(i, 119);
          const reduced = baseStats && stats[i] < baseStats[i];
          return (
            <Fragment key={label}>
              <circle cx={current[i][0]} cy={current[i][1]} r="3" fill="#67486f" />
              <text x={x} y={Math.max(9, y + 7)} textAnchor="middle" fontSize="15" fill="#49384f" fontWeight="700">
                {label}
              </text>
              <text x={x} y={Math.max(24, y + 24)} textAnchor="middle" fontSize="14"
                fill={reduced ? "#ac3048" : "#655e68"} fontWeight={reduced ? 700 : 400}>
                {stats[i]}/{maximum}
              </text>
            </Fragment>
          );
        })}
      </svg>
    </div>
  );
}

function Silhouette({ conditions }: { conditions: Condition[] }) {
  const affected = conditions.filter((condition) => condition.part);
  const parts = new Set(affected.map((condition) => condition.part));
  const description = affected.map((condition) => condition.description + " " + condition.kind).join(", ");
  const highlight = "#b43750";
  return (
    <svg className="silhouette" viewBox="0 0 110 184" role="img" aria-label={description || "신체 상태"}>
      <g fill="#aaa9b0" stroke="white" strokeWidth="1.6">
        <path d="M43 16Q43 2 55 2T67 16Q65 31 55 31T43 16" />
        <path d="M48 29Q55 35 62 29L75 36 69 78H41L35 36Z" />
        <path d="M41 78H69L73 94 55 102 37 94Z" />
        {(["right", "left"] as const).map((side) => (
          <g key={side} transform={side === "left" ? "translate(110 0) scale(-1 1)" : undefined}>
            <path d="M35 36Q26 38 25 48L19 69 31 73 39 57Z" />
            <g fill={parts.has(`${side}Forearm`) ? highlight : undefined}>
              <path d="M19 69L31 73 20 99 12 96Z" />
              <path d="M12 96L20 99 21 109Q19 112 17 107L13 116Q9 119 6 112Z" />
            </g>
            <path d="M37 94L55 102 52 132 37 130 35 110Z" />
            <g fill={parts.has(`${side}LowerLeg`) ? highlight : undefined}>
              <path d="M37 130L52 132 48 168H38L35 145Z" />
              <path d="M38 168H48V181H28Q24 178 30 175Z" />
            </g>
            {parts.has(`${side}Ear`) && <ellipse cx="43" cy="17" rx="3" ry="5" fill={highlight} stroke="none" />}
            {parts.has(`${side}Eye`) && <circle cx="49" cy="16" r="3.2" fill={highlight} stroke="none" />}
          </g>
        ))}
      </g>
    </svg>
  );
}

function StatusRow({ condition, onLayout }: { condition: Condition; onLayout?: () => void }) {
  const { type, kind, description, penalty, remaining } = condition;
  const copy = useRef<HTMLSpanElement>(null);
  const [clipped, setClipped] = useState(false);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    const node = copy.current;
    if (!node) return;
    const measure = () => {
      const open = node.classList.contains("unfolded");
      node.classList.remove("unfolded");
      setClipped(node.scrollWidth > node.clientWidth + 1);
      node.classList.toggle("unfolded", open);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [description]);
  useEffect(() => onLayout?.(), [clipped, expanded, onLayout]);

  return (
    <button type="button" className={"status-entry " + type} disabled={!clipped}
      aria-expanded={clipped ? expanded : undefined} onClick={() => setExpanded(!expanded)}>
      <b>{kind}</b>
      <span className={clipped && expanded ? "rp-copy unfolded" : "rp-copy"} ref={copy}>{description}</span>
      <span className="status-meta">
        {penalty && <strong>{penalty}</strong>}
        {remaining ? <time>{remaining} 남음</time> : type === "loss" && <span>치료 필요</span>}
      </span>
    </button>
  );
}

type StatsProps = { profile: Member; always?: boolean; onLayout?: () => void };

export function Stats({ profile, always = false, onLayout }: StatsProps) {
  const [expanded, setExpanded] = useState(always);
  const conditions = profile.conditions ?? [];
  const rate = Math.max(0, Math.min(100, profile.pollution));
  const state = expanded ? "stats-expanded" : "stats-summary";
  const style = always ? "profile-stats" : "home-stats";
  useEffect(() => {
    if (!onLayout) return;
    onLayout();
    window.addEventListener("resize", onLayout);
    return () => window.removeEventListener("resize", onLayout);
  }, [expanded, profile, onLayout]);

  const bar = (
    <span className="row contamination-line">
      <span className="contamination-track grow" role="progressbar" aria-label="오염도" aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100}>
        <span className="contamination-fill" style={{ width: rate + "%" }} />
      </span>
      <strong className="contamination-number mono">{rate}%</strong>
    </span>
  );
  return (
    <section className={`card stats-panel ${state} ${style}`}>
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
        <button type="button" className="stats-trigger" aria-expanded={expanded} aria-controls="home-stat-details" onClick={() => setExpanded(!expanded)}>
          <span className="row between contamination-head">
            <span className="stat-label">오염도</span>
            <span className="stats-trigger-label">
              능력치 <Icon name={expanded ? "up" : "down"} small />
            </span>
          </span>
          {bar}
        </button>
      )}
      <div className="stat-detail" id={always ? undefined : "home-stat-details"}>
        {expanded && (
          <div className="body-chart">
            <div className="body-cell">
              <Silhouette conditions={conditions} />
            </div>
            <Radar profile={profile} />
          </div>
        )}
        <div className="conditions">
          {conditions.map((condition) => <StatusRow key={condition.id} condition={condition} onLayout={onLayout} />)}
        </div>
      </div>
    </section>
  );
}
