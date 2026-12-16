import { useEffect, useRef, useState } from "react";
import type { PortalData } from "./portal";

type Props = { grades: PortalData["grades"]; admin?: boolean };

export function GradeHelp({ grades, admin = false }: Props) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node || !open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  const icon = (
    <svg width={admin ? 13 : 11} height={admin ? 13 : 11} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M3.35 3.6C3.38.45 8.72.46 8.65 3.5C8.6 5.55 6 5.2 6 7.45"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx="6" cy="10.2" r="1" fill="currentColor" />
    </svg>
  );
  return (
    <>
      <button
        type="button"
        className="grade-help"
        aria-label="괴담 등급 안내"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {admin ? icon : <span aria-hidden="true">{icon}</span>}
      </button>
      {open && (
        <dialog
          ref={dialog}
          className={admin ? "admin-grade-dialog" : "dialog runner-grade-dialog"}
          aria-labelledby="grade-guide-title"
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const rect = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < rect.left ||
              event.clientX > rect.right ||
              event.clientY < rect.top ||
              event.clientY > rect.bottom
            )
              event.currentTarget.close();
          }}
        >
          <h2 id="grade-guide-title">괴담 등급 안내</h2>
          <div className="grade-guide-body">
            <table className="grade-guide-table">
              <thead>
                <tr>
                  <th scope="col">등급</th>
                  <th scope="col">내용</th>
                </tr>
              </thead>
              <tbody>
                {grades.length ? (
                  grades.map((g) => (
                    <tr key={g.id}>
                      <th scope="row">
                        <span className="grade-badge" style={{ background: g.color, color: g.ink }}>
                          {g.name}
                        </span>
                      </th>
                      <td>{g.description}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={2}>등록된 등급이 없습니다.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="grade-guide-actions">
            <button
              type="button"
              className={admin ? "btn primary" : "btn full"}
              onClick={() => dialog.current?.close()}
            >
              닫기
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
