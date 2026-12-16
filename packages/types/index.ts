export type Site = "admin" | "agency" | "company";
export type Seat = {
  remaining?: number;
  site: Site;
  id: string;
  team: string;
  rank_name: string;
  maximum: number;
};
export type Account = { id: string; display_name: string; staff: boolean; site: Site | null };
export type Person = { id: string; name: string; alias: string | null; number: string | null; slot: string; site: Site };
export type Profile = Person & { points: number; stats: number[]; pollution: number };
export type Article = {
  id: string;
  title: string;
  body: string;
  kind: string;
  site: Site | null;
  published: boolean;
  price: number;
  capacity: number;
  starts_at: string;
  ends_at: string;
};
export interface PendingRules {
  useItem(product: string, quantity: number): Promise<void>;
  enterExpedition(task: string): Promise<URL>;
  inviteGroup(members: string[]): Promise<string>;
  lockManual(task: string): Promise<string>;
  settleRound(round: string): Promise<void>;
}
