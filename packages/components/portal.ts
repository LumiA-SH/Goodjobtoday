import type { ManualVersion } from "./Manual";
import type { Account, Person, Seat, Profile } from "../types";
export type Faction = "agency" | "company";
export type Condition = {
  id: string;
  type: "loss" | "wound" | "timed";
  kind: string;
  description: string;
  penalty?: string;
  remaining?: string;
  part?: `${"left" | "right"}${"Forearm" | "LowerLeg" | "Eye" | "Ear"}`;
};
export type Member = Profile & {
  team: string;
  rank: string;
  maximum: number;
  baseStats?: number[];
  conditions?: Condition[];
};
export type Entry = { id: string; title: string; body: string; date: string; category: string };
export type Task = Entry & {
  code: string;
  capacity: number;
  grade: string;
  status: string;
  visible: boolean;
  joint: boolean;
  manualVersions?: ManualVersion[];
};

export type Assignment = {
  taskId: string;
  status: "queued" | "recruiting" | "ready" | "in_progress";
  participants: { id: string; name: string }[];
  imageUrl?: string;
  queuePosition?: number;
  deadline?: string;
};
export type Product = {
  id: string;
  title: string;
  category: string;
  options: { id: string; name: string; body: string; price: number; sale: boolean }[];
};
export type PortalData = {
  staffView: boolean;
  profile: Member | null;
  dm: boolean;
  seats: (Seat & { capacity: number })[];
  people: Person[];
  tips: string[];
  notices: Entry[];
  calendar: Entry[];
  grades: { id: string; name: string; description: string; color: string; ink: string }[];
  tasks: Task[];
  assignment?: Assignment | null;
  products: Product[];
  invites: { id: string; code: string; enabled: boolean; used_by: string | null; name: string; date: string }[];
  accounts: { id: string; site: Faction | null; name: string; login: string; staff: boolean; root: boolean }[];
  logs: { id: string; actor: string; type: string; action: string; date: string; site: Faction; category: string }[];
  networks: { site: Faction; enabled: boolean }[];
};
export type Screen = {
  data: PortalData;
  page: string;
  faction: Faction;
  account: Account;
  selection?: string;
  go: (label: string, site?: Faction, selection?: string) => void;
  reload: () => void;
  logout: () => void;
};
export const factions = ["company", "agency"] as const;
export const brand = { company: "백일몽 주식회사", agency: "초자연재난관리국" };
export const common: Record<string, string> = {
  "권한 관리": "운영 권한 관리",
  "초대 코드": "초대 코드 관리",
  "운영 로그": "로그",
  "데이터 관리": "데이터 관리",
  공지사항: "공지사항",
  일정: "일정 관리",
  "공동 괴담": "공동 괴담 관리",
  "통신 설정": "시스템 설정",
};
export const separate: Record<string, string> = {
  "캐릭터 관리": "계정 및 캐릭터 관리",
  괴담: "괴담 관리",
  매뉴얼: "괴담 매뉴얼 관리",
  등급표: "괴담 등급표 관리",
  상품: "복지몰 관리",
};
export const adminPages = [...Object.keys(common), ...Object.keys(separate), "조직도", "홈 화면 팁", "경고 및 메모"];
export const pages: Record<string, string> = {
  홈: "home",
  "캐릭터 등록": "registration",
  괴담: "tasks",
  DM: "messages",
  상품: "shop",
  프로필: "profile",
  공지사항: "notice",
  일정: "calendar",
  조직도: "roster",
  "보유 물품": "inventory",
  매뉴얼: "manual",
  "탐사 이력": "history",
  포인트: "points",
  설정: "settings",
};
export const money = (n?: number) => (n === undefined ? "—" : n.toLocaleString("ko-KR") + " P");
export const date = (s: string) => new Date(s).toLocaleDateString("ko-KR");
