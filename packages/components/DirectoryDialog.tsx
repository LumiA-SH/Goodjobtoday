import { useEffect, useRef, useState } from "react";
import type { Person, Seat } from "../types";
import { Icon } from "./Icon";

export function DirectoryDialog({ person, rank, photo, agency, close }: {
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
