import { useEffect, useRef, useState, type ReactNode } from "react";

const storageKey = "ohasu:admin:sidebar-width";
const minimum = 160;

function savedWidth() {
  try {
    const width = Number(localStorage.getItem(storageKey));
    return width >= minimum && width <= 420 ? width : null;
  } catch {
    return null;
  }
}

function runnerUrl(configured: string | undefined, port: number) {
  if (configured) return configured;
  const url = new URL("/", window.location.origin);
  url.port = String(import.meta.env.DEV ? port : port + 1000);
  return url.href;
}

function RunnerLinks() {
  const links = [
    ["백일몽", runnerUrl(import.meta.env.VITE_COMPANY_URL, 3001)],
    ["재난관리국", runnerUrl(import.meta.env.VITE_AGENCY_URL, 3002)],
  ];
  return (
    <nav className="preview-nav" aria-label="러너 사이트 바로가기">
      <div className="sidelabel">러너 사이트 바로가기</div>
      {links.map(([name, href]) => (
        <a key={name} className="preview-nav-button" href={href} target="_blank" rel="noopener noreferrer" title={name + " 새 탭에서 열기"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="2" width="12" height="20" rx="2" />
            <path d="M10 18h4" />
          </svg>
          <span>{name} 바로가기</span>
        </a>
      ))}
    </nav>
  );
}

export function AdminSidebar({ children }: { children: ReactNode }) {
  const [preferred, setPreferred] = useState(savedWidth);
  const [viewport, setViewport] = useState(window.innerWidth);
  const start = useRef(0);
  const maximum = Math.min(420, Math.floor(viewport * 0.4));
  const width = Math.min(preferred ?? (viewport <= 900 ? 200 : 252), maximum);

  useEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  function adjust(next: number | null, persist = true) {
    const size = next === null ? null : Math.round(Math.max(minimum, Math.min(next, maximum)));
    setPreferred(size);
    if (!persist) return;
    try {
      if (size === null) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, String(size));
    } catch {
      // 저장소가 차단돼도 현재 화면에서는 너비 조절을 유지한다.
    }
  }

  return (
    <div className="admin-sidebar" style={{ width }}>
      <aside id="admin-menu" className="side">
        {children}
        <RunnerLinks />
      </aside>
      <div className="sidebar-resizer" role="separator" tabIndex={0} aria-label="운영 메뉴 너비"
        aria-controls="admin-menu" aria-orientation="vertical" aria-valuemin={minimum} aria-valuemax={maximum}
        aria-valuenow={width} title="드래그하여 너비 조절 · 두 번 클릭하여 초기화"
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          start.current = event.clientX - width;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) adjust(event.clientX - start.current, false);
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) adjust(event.clientX - start.current);
        }}
        onDoubleClick={() => adjust(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") adjust(width - 10);
          else if (event.key === "ArrowRight") adjust(width + 10);
          else if (event.key === "Home") adjust(minimum);
          else if (event.key === "End") adjust(maximum);
          else if (event.key === "Enter") adjust(null);
          else return;
          event.preventDefault();
        }}
      />
    </div>
  );
}
