// Типы ответов API бэкенда (backend/web.py). Контракт: context/05_api_contract.md

export type Status = 'new' | 'in_work' | 'done' | 'rejected';
export type Verdict = 'scam' | 'suspicious' | string;
export type ReqKey = 'cards' | 'phones' | 'ibans' | 'domains' | 'usernames' | 'tme';
export const REQ_KEYS: ReqKey[] = ['cards', 'phones', 'ibans', 'domains', 'usernames', 'tme'];
export const STATUSES: Status[] = ['new', 'in_work', 'done', 'rejected'];

/** Справочник схем: тексты бота из backend/schemes.py (на русском), см. GET /api/schemes. */
export interface SchemeInfo {
  id: string;
  label: { ru: string; kz: string };
  hint: string;
  what: string;
  do: string[];
  law: string | null;
  law_kz?: string | null; // казахский вариант статьи из schemes.py (есть не у всех схем)
}

export interface Labels {
  schemes: { ru: Record<string, string>; kz: Record<string, string> };
  flags: { ru: Record<string, string>; kz: Record<string, string> };
  demo: boolean;
}

export interface TicketShort {
  id: number;
  created: string;
  verdict: Verdict;
  scheme: string;
  status: Status;
  contacts: string[];
  preview: string;
  requisites: number;
}

export interface AuditRow {
  id: number;
  ts: string;
  who: string;
  action: string;
  ticket_id: number | null;
  detail: string;
}

export interface Actor {
  chat_id: number;
  name: string;
  username: string;
}

export interface ActiveCase {
  chat_id: number;
  ticket_id: number;
  actor: string;
  turns: number;
  typing: boolean;
  started: string;
}

export interface Stats {
  total: number;
  by_status: Record<Status, number>;
  by_scheme: [string, number][];
  requisites: Partial<Record<ReqKey, number>>;
  requisites_total: number;
  per_day: [string, number][];
}

export interface AppState {
  stats: Stats;
  tickets: TicketShort[];
  actors: Actor[];
  active: ActiveCase[];
  budget: { used: number; limit: number };
  audit: AuditRow[];
  now: string;
}

export interface ReportData {
  scheme: string;
  flags: string[];
  turns: number;
  actor: string;
  started: string;
  finished: string;
  cards: string[];
  phones: string[];
  ibans: string[];
  domains: string[];
  usernames: string[];
  tme: string[];
  antifraud_sent?: boolean;
  [k: string]: unknown;
}

export interface Ticket {
  id: number;
  created: string;
  verdict: Verdict;
  scheme: string;
  text: string;
  contacts: string[];
  status: Status;
  target_chat: number | null;
  report_data: ReportData | null;
}

export interface Message {
  id: number;
  ts: string;
  chat_id: number;
  ticket_id: number;
  role: 'agent' | 'scammer';
  text: string;
}

export interface TicketDetail {
  ticket: Ticket;
  messages: Message[];
  case: ActiveCase | null;
  related: { id: number; common: number }[];
  audit: AuditRow[];
}

export interface ExportRow {
  id: number;
  created: string;
  status: Status;
  verdict: Verdict;
  scheme: string;
  turns: number | null;
  flags: string[];
  cards: string[];
  phones: string[];
  ibans: string[];
  domains: string[];
  usernames: string[];
  tme: string[];
  antifraud_sent: boolean;
}

export interface GraphNode {
  id: string;
  kind: 'case' | ReqKey;
  ticket_id?: number;
  scheme?: string;
  status?: Status;
  label?: string;
}
export interface GraphData {
  nodes: GraphNode[];
  edges: { source: string; target: string }[];
}

export type ActionCode =
  | 'ok' | 'not_new' | 'no_actors' | 'pick_actor' | 'agent_unavailable' | 'send_failed' | 'bad_mode' | 'actor_busy'
  | 'no_messages' | 'no_case' | 'consent_required' | string;
