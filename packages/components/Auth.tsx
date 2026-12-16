import { CharacterFields, uploadPortrait } from "./CharacterFields";
import { useState, type FormEvent } from "react";
import { titles } from "../constants";
import { database, loginAddress, signIn, value } from "../services";
import type { Seat, Site } from "../types";
import { message } from "../utils";

export function Auth({ site }: { site: Site }) {
  const admin = site === "admin";
  const [signup, toggle] = useState(false);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const second = seats.length > 0;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const get = (key: string) => String(data.get(key) ?? "").trim();
    setError("");
    setBusy(true);
    try {
      const db = database();
      if (!get("userid")) throw Error("아이디를 입력하세요.");
      if (signup && !(await value(db.rpc("signup_ready")))) throw Error("가입 준비 중입니다.");
      const code = get("invite").toUpperCase();
      if (signup && !admin && !second) {
        const slots: Seat[] = await value(db.rpc("vacancies", { p_site: site, p_code: code }));
        if (!slots.length) throw Error("초대 코드가 유효하지 않거나 공석이 없습니다.");
        setSeats(slots);
        return;
      }
      const password = String(data.get("password"));
      if (!signup) {
        await signIn(site, get("userid"), password);
        return;
      }
      if (admin && password !== data.get("confirm")) throw Error("비밀번호가 일치하지 않습니다.");
      const credentials = { email: loginAddress(site, get("userid")), password };
      if (!get("name") || (site === "company" && !get("alias"))) throw Error("등록 정보를 확인하세요.");
      const result = await value(
        db.auth.signUp({
          ...credentials,
          options: {
            data: admin
              ? { name: get("name") }
              : { site, code, slot: get("slot"), name: get("name"), alias: get("alias") },
          },
        }),
      );
      if (!result.session) throw Error("가입 세션이 없습니다. 인증 설정을 확인하세요.");
      if (!admin) await uploadPortrait(result.session.user.id, data.get("photo"));
    } catch (e) {
      const cause = message(e);
      if (cause.includes("User already registered")) setError("이미 사용 중인 아이디입니다.");
      else if (cause.includes("Database error saving new user")) {
        setSeats([]);
        setError(admin ? "가입 정보를 저장하지 못했습니다. 아이디와 표시 이름을 확인하세요." : "가입 정보를 저장하지 못했습니다. 초대 코드와 공석을 다시 확인하세요.");
      } else if (cause.includes("Invalid login credentials")) setError("아이디 또는 비밀번호를 확인하세요.");
      else setError(cause);
    } finally {
      setBusy(false);
    }
  }
  const field = (name: string, label: string, type = "text") => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        placeholder={admin ? "" : label + " 입력"}
        required
        minLength={name === "invite" ? 24 : 1}
        maxLength={name === "invite" ? 24 : undefined}
      />
    </div>
  );
  const heading = second ? (site === "agency" ? "요원정보 등록" : "사원정보 등록") : signup ? "회원가입" : "로그인";
  return (
    <main
      className={
        admin ? "admin-auth" : "loginwrap auth-v20" + (signup ? " is-registration" : "") + (second ? " is-profile" : "")
      }
    >
      <section className={admin ? "admin-auth-card" : "loginbox"}>
        {admin ? (
          <header className="admin-auth-header">
            <p>괴출 통합 운영</p>
            <h1>운영진 {heading}</h1>
          </header>
        ) : (
          <div className="loginbrand">
            <img className="brand-logo" src={import.meta.env.BASE_URL + "logo.webp"} alt="" />
            <div>
              <h1>{titles[site]}</h1>
              <p className="eyebrow">EMPLOYEE PORTAL</p>
            </div>
          </div>
        )}
        <div className={admin ? "" : "card loginpanel"}>
          {!admin && (
            <div className="auth-heading">
              <h2>{heading}</h2>
              <p>
                {signup
                  ? "계정 및 캐릭터 정보를 입력해 주세요."
                  : site === "agency"
                    ? "초자연재난관리국 요원 전용 업무망입니다."
                    : "백일몽 임직원 전용 업무 포털입니다."}
              </p>
            </div>
          )}
          <form key={admin && signup ? "signup" : "auth"} onSubmit={submit} id={admin ? "admin-login-form" : "authform"}>
            <div hidden={second}>
              {signup && admin && field("name", "표시 이름")}
              {signup && !admin && field("invite", "초대코드")}
              {field("userid", admin ? "로그인 ID" : "아이디")}
              {field("password", "비밀번호", "password")}
              {signup && admin && (
                <>
                  {field("confirm", "비밀번호 확인", "password")}
                  <p className="admin-auth-field-help">최고 관리자가 신청을 승인하면 가입이 완료됩니다. 기존 러너는 가입 없이 권한을 요청하세요.</p>
                </>
              )}
            </div>
            {second && (
              <>
                <CharacterFields site={site} seats={seats} />
                <button type="button" className="btn secondary" onClick={() => setSeats([])}>
                  이전
                </button>
              </>
            )}
            {error && (
              <p role="alert" className={admin ? "admin-auth-error" : "auth-error"}>
                {error}
              </p>
            )}
            <button disabled={busy} className={admin ? "btn primary admin-auth-submit" : "btn full auth-primary"}>
              {busy ? "처리 중…" : signup ? (admin ? "회원가입 신청" : second ? "가입 완료" : "다음") : "로그인"}
            </button>
          </form>
          {admin && (
            <button type="button" className="admin-auth-link" disabled={busy} onClick={() => {
              toggle(!signup);
              setError("");
            }}>
              {signup ? "로그인으로 돌아가기" : "회원가입"}
            </button>
          )}
          {!admin && !second && (
            <div className={"auth-links"}>
              <span>{signup ? "이미 계정이 있으신가요?" : "처음 이용하시나요?"}</span>
              <button
                className="auth-textbtn"
                onClick={() => {
                  toggle(!signup);
                  setError("");
                }}
              >
                {signup ? "로그인" : "회원가입"}
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
