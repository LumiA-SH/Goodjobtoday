import { AdminSidebar } from "./AdminSidebar";
import { createRoot } from "react-dom/client";
import { BrowserRouter, useLocation, useNavigate } from "react-router";
import { useState, useEffect } from "react";
import { useIdentity, useLayout } from "../hooks";
import { titles } from "../constants";
import { Icon } from "./Icon";
import { adminPages, brand, common, separate, factions, pages, type PortalData, type Faction } from "./portal";
import type { Account, Site } from "../types";
import { configurationError, database, value } from "../services";
import { message } from "../utils";
import { Auth } from "./Auth";
import { Fragment, lazy, Suspense } from "react";
const Admin = lazy(() => import("./Admin"));
const Runner = lazy(() => import("./Runner"));

function App({ site }: { site: Site }) {
  const id = useIdentity();
  if (configurationError) return <p role="alert">{configurationError}</p>;
  if (id === undefined) return <p>불러오는 중…</p>;
  return id ? <Portal key={id} id={id} site={site} /> : <Auth site={site} />;
}
function Portal({ id, site }: { id: string; site: Site }) {
  const [account, set] = useState<Account>();
  const [error, fail] = useState("");
  const [pending, setPending] = useState(false);
  const [open, toggle] = useState(false);
  const navigate = useNavigate();
  const { wide } = useLayout();

  const location = useLocation();
  const admin = site === "admin";
  const faction: Faction =
    site === "agency" || (admin && new URLSearchParams(location.search).get("site") === "agency")
      ? "agency"
      : "company";
  const agency = faction === "agency";
  const path = decodeURI(location.pathname.slice(1).replace(/\/$/, ""));
  const page = admin
    ? adminPages.includes(path)
      ? path
      : "캐릭터 관리"
    : Object.hasOwn(pages, path)
      ? path
      : "홈";
  const [data, update] = useState<PortalData>();
  const [revision, refresh] = useState(0);
  const reload = () => refresh((n) => n + 1);
  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const db = database();
        const a = await value<Account | null>(db.rpc("my_account"));
        if (!active) return;
        if (!a && admin) {
          const waiting = await value(db.rpc("cms_request_pending"));
          if (!active) return;
          if (waiting) {
            set(undefined);
            update(undefined);
            fail("");
            setPending(true);
            return;
          }
        }
        setPending(false);
        if (!a || (!a.staff && (admin || a.site !== site))) {
          set(undefined);
          update(undefined);
          fail(
            !a
              ? "활성 계정 정보를 찾을 수 없습니다."
              : admin
                ? "운영 권한이 필요합니다. 최고 관리자에게 로그인 ID를 알려 권한 부여를 요청하세요."
                : "운영진 권한이 없거나 소속이 다른 계정입니다.",
          );
          return;
        }
        const view: PortalData = await value(db.rpc("portal_view", { p_site: faction, p_cms: admin }));
        if (active) {
          set(a);
          update(view);
          fail("");
        }
      } catch (e) {
        if (active) {
          setPending(false);
          update(undefined);
          fail(message(e));
        }
      }
    };
    void check();
    window.addEventListener("focus", check);
    return () => {
      active = false;
      window.removeEventListener("focus", check);
    };
  }, [id, site, faction, admin, revision]);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector(".workspace")?.scrollTo(0, 0);
    toggle(false);
  }, [location.key]);
  useEffect(() => {
    if (wide && !admin) toggle(false);
  }, [wide, admin]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const logout = () => void database().auth.signOut({ scope: "local" });
  const go = (label: string, target = faction, selection?: string) => {
    if (target !== faction) update(undefined);
    navigate("/" + label + (admin ? "?site=" + target : ""), { state: { selection } });
    toggle(false);
  };
  if (pending)
    return (
      <main className="admin-auth">
        <section className="admin-auth-card">
          <header className="admin-auth-header">
            <p>괴출 통합 운영</p>
            <h1>회원가입 승인 대기</h1>
          </header>
          <p className="admin-auth-success" role="status">신청이 접수되었습니다. 최고 관리자가 승인하면 CMS를 이용할 수 있습니다.</p>
          <button className="btn primary admin-auth-submit" onClick={reload}>승인 상태 확인</button>
          <button className="admin-auth-link" onClick={logout}>로그아웃</button>
        </section>
      </main>
    );
  if (error)
    return (
      <div className={admin ? "admin-auth" : "loginwrap"}>
        <section className={admin ? "admin-auth-card" : "card loginpanel"}>
          <p role="alert">{error}</p>
          <button className="btn primary" onClick={logout}>
            로그아웃
          </button>
        </section>
      </div>
    );
  if (!data || !account) return <p className="empty">불러오는 중…</p>;
  const selection = typeof location.state?.selection === "string" ? location.state.selection : undefined;
  const screen = { page, selection, faction, data, go, reload, account, logout };
  const body = (
    <Suspense fallback={<p className="empty">불러오는 중…</p>}>
      {admin ? <Admin key={location.key} {...screen} /> : <Runner key={location.key} {...screen} />}
    </Suspense>
  );
  const section = page === "조직도" ? "캐릭터 관리" : page === "홈 화면 팁" ? "통신 설정" : page;
  const menu = (entries: Record<string, string>, scope?: Faction) =>
    Object.entries(entries).map(([key, name]) => {
      const active = section === key && (!scope || scope === faction);
      return (
        <button key={key} data-section={key} data-scope={scope} className={active ? "active" : ""} onClick={() => go(key, scope)}>
          {key === "상품" && scope === "agency" ? "보급소 관리" : name}
        </button>
      );
    });
  if (admin)
    return (
      <div className={"admin admin14 " + (open ? "drawer-open" : "")}>
        <AdminSidebar>
          <div className="sidebrand">
            <b>운영 관리</b>
            <button className="mobile-close" onClick={() => toggle(false)} aria-label="메뉴 닫기">
              ×
            </button>
          </div>
          <div className="adminPages">
            <div className="sidelabel">통합 운영</div>
            {menu(common)}
            {factions.map((f) => (
              <Fragment key={f}>
                <div className="sidelabel faction-label">{brand[f]}</div>
                {menu(separate, f)}
              </Fragment>
            ))}
            <div className="admin-account">
              <div className="admin-account-copy">
                <strong>{account.display_name}</strong>
                <small>{data.accounts.find((a) => a.id === id)?.login}</small>
              </div>
              <button onClick={logout}>로그아웃</button>
            </div>
          </div>
        </AdminSidebar>
        <button className="admin-scrim" onClick={() => toggle(false)} aria-label="메뉴 닫기" />
        <nav className="admin-mobile-header">
          <strong>운영 관리</strong>
          <button className="btn" onClick={() => toggle(true)} aria-label="운영 메뉴 열기">
            ☰
          </button>
        </nav>
        <main className="workspace">
          <div className="page">{body}</div>
        </main>
      </div>
    );
  const mainLinks = [
    { label: "홈", icon: "home" },
    { label: "괴담", icon: "tasks", name: "업무" },
    { label: "DM", icon: "dm" },
    { label: "상품", icon: "shop", name: agency ? "보급소" : "복지몰" },
    { label: "프로필", icon: "user", name: agency ? "요원정보" : "사원정보" },
  ];
  const serviceLinks = [
    { label: "공지사항", icon: "notice", name: agency ? "업무 공지" : "사내 공지" },
    { label: "일정", icon: "calendar" },
    { label: "조직도", icon: "group" },
    { label: "매뉴얼", icon: "tasks", name: agency ? "재난 관리 매뉴얼" : "어둠 관리 매뉴얼" },
    { label: "보유 물품", icon: "box" },
  ];
  const settings = { label: "설정", icon: "settings" };
  const nav = (style: string) => ({ label, icon, name = label }: { label: string; icon: string; name?: string }) => {
    const active = page === label;
    const className = style + (active ? " active" : "");
    return (
      <button type="button" key={label} className={className} data-page={pages[label]} aria-current={active ? "page" : undefined} onClick={() => go(label)}>
        <Icon name={icon} />
        <span>{name}</span>
        {style === "menu-row" && <Icon name="right" small />}
      </button>
    );
  };
  const sideNav = nav("sidenav");
  const menuRow = nav("menu-row");
  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand" onClick={() => go("홈")}>
          <img className="brand-logo" src={import.meta.env.BASE_URL + "logo.webp"} alt="" />
          <span>
            <b>{titles[site]}</b>
            <small>{agency ? "RESPONSE BUREAU" : "EMPLOYEE PORTAL"}</small>
          </span>
        </button>
        <div className="top-actions">
          <span className={"network-state " + (!data.dm ? "network-off" : "")}>
            <i />
            {!data.dm
              ? "통신망 일부 장애"
              : data.staffView
                ? "운영진"
                : agency
                  ? "업무망 정상 운영"
                  : "사내망 정상 운영"}
          </span>
          <button className="top-icon" aria-label={open ? "전체 메뉴 닫기" : "전체 메뉴 열기"} aria-expanded={open} onClick={() => toggle(!open)}>
            <Icon name={open ? "close" : "menu"} />
          </button>
        </div>
      </header>
      <aside className="sidebar" aria-label="전체 메뉴">
        <div className="sideheading">주 메뉴</div>
        {mainLinks.map(sideNav)}
        <div className="sideheading">사내 서비스</div>
        {serviceLinks.map(sideNav)}
        <div className="sidebottom">
          {sideNav(settings)}
          <button className="sidenav" onClick={logout}>
            <Icon name="logout" />
            로그아웃
          </button>
        </div>
      </aside>
      <main className="main" id="main" data-page={pages[page]} tabIndex={-1}>
        {body}
      </main>
      <nav className="bottomnav">{mainLinks.map(nav("navitem"))}</nav>
      {!wide && open && (
        <div className="menu-layer">
          <div className="menu-shade" onClick={() => toggle(false)} />
          <nav className="app-menu" aria-label="전체 메뉴">
            <div className="drawer-heading">
              <b>전체 메뉴</b>
            </div>
            {serviceLinks.map(menuRow)}
            <div className="divider" />
            {menuRow(settings)}
            <button className="menu-row" onClick={logout}>
              <Icon name="logout" />
              <span>로그아웃</span>
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}
export function mount(site: Site) {
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Backspace" || event.isComposing) return;
    const target = event.composedPath()[0];
    if (target instanceof HTMLElement && target.isContentEditable) return;
    if (target instanceof HTMLTextAreaElement && !target.readOnly && !target.disabled) return;
    if (target instanceof HTMLInputElement && !target.readOnly && !target.disabled &&
        /^(text|search|tel|url|email|password|number|date|time|datetime-local|month|week)$/.test(target.type)) return;
    event.preventDefault();
  });
  createRoot(document.getElementById(site === "admin" ? "view" : "app")!).render(
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App site={site} />
    </BrowserRouter>,
  );
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    const scope = import.meta.env.BASE_URL;
    void navigator.serviceWorker.register(scope + "sw.js", { scope });
  }
}
