import { factions } from "./portal";

const scopes = [
  ["characters", "계정 및 캐릭터 데이터", "계정, 소속, 직급, 캐릭터 정보 및 보유 물품"],
  ["tasks", "괴담 및 매뉴얼 데이터", "괴담, 매뉴얼 버전 및 괴담 등급표"],
  ["products", "아이템 데이터", "아이템 및 상품 설정"],
] as const;

function DataButtons({ scope, label }: { scope: string; label: string }) {
  return (
    <div
      className="ops-data-buttons"
      role="group"
      aria-label={label}
      title="데이터 가져오기와 내보내기는 아직 지원되지 않습니다."
    >
      <button className="btn" type="button" data-scope={scope} disabled>
        내보내기
      </button>
      <button className="btn primary" type="button" data-scope={scope} disabled>
        가져오기
      </button>
    </div>
  );
}

export function DataManagement() {
  return (
    <>
      <section className="panel ops-data-card">
        <div className="panelhead">
          <h2>전체 데이터</h2>
        </div>
        <DataButtons scope="all" label="전체 데이터" />
        <p className="sub ops-meta">양 진영 및 공통 운영 데이터를 한 번에 백업하거나 복원합니다.</p>
      </section>
      {scopes.map(([key, title, description]) => (
        <section key={key} className="panel ops-data-card">
          <div className="panelhead">
            <h2>{title}</h2>
          </div>
          <div className="ops-data-factions">
            {factions.map((site) => {
              const name = site === "company" ? "백일몽" : "초자연재난관리국";
              return (
                <div key={site}>
                  <h3>{name}</h3>
                  <DataButtons scope={site + ":" + key} label={name + " " + title} />
                </div>
              );
            })}
          </div>
          <p className="sub ops-meta">{description}</p>
        </section>
      ))}
    </>
  );
}
