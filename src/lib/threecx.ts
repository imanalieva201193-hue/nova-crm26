// Pure rules for 3CX call rows read from a Google Sheet.
export type ThreecxCall = { call_key: string; call_time: string | null; direction: string | null; from_number: string | null; to_number: string | null; phone_key: string | null; agent: string | null; status: string | null; duration_sec: number | null; talk_sec: number | null };

export function sheetCsvUrl(link: string): string | null {
  const id = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(link.trim())?.[1];
  if (!id) return null;
  const gid = /[#?&]gid=(\d+)/.exec(link)?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ""}`;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim()));
}

const FIELDS: Record<string, RegExp> = {
  date: /^(дата|date)$/i,
  time: /call ?time|start|время|дата|date|когда/i,
  client: /номер клиента|client|клиент|caller/i,
  from: /^from|caller|от кого|звонящ|^от\b|источник/i,
  to: /^to\b|destination|кому|назнач|куда/i,
  direction: /direction|направлен|тип|type/i,
  status: /status|статус|result|результат|состояни/i,
  agent: /agent|оператор|сотрудник|менеджер/i,
  ext: /extension|добавоч|^доб/i,
  talk: /talk|разговор|talking/i,
  duration: /duration|длительн|продолж|ringing/i,
};

export function mapHeaders(header: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  header.forEach((h, i) => { for (const [k, re] of Object.entries(FIELDS)) if (out[k] === undefined && re.test(h.trim())) { out[k] = i; break; } });
  return out;
}

export function phoneKey(v: string | null | undefined): string | null {
  const d = (v ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : null;
}

export function toSeconds(v: string | undefined): number | null {
  const s = (v ?? "").trim(); if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  const p = s.split(":").map(Number); if (p.some(n => !Number.isFinite(n))) return null;
  return p.reduce((a, n) => a * 60 + n, 0);
}

export function toIso(v: string | undefined): string | null {
  const s = (v ?? "").trim(); if (!s) return null;
  const m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})[ T,]*(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
  // Bishkek time (UTC+6) when the sheet has no zone.
  if (m) return new Date(`${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}T${m[4]!.padStart(2, "0")}:${m[5]}:${m[6] ?? "00"}+06:00`).toISOString();
  const m2 = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (m2) return new Date(`${m2[1]}-${m2[2]}-${m2[3]}T${m2[4]!.padStart(2, "0")}:${m2[5]}:${m2[6] ?? "00"}+06:00`).toISOString();
  const d = new Date(s); return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export function rowsToCalls(rows: string[][]): ThreecxCall[] {
  if (rows.length < 2) return [];
  const map = mapHeaders(rows[0] ?? []);
  const get = (r: string[], k: string) => (map[k] === undefined ? undefined : r[map[k]]?.trim() || undefined);
  const seen = new Set<string>(); const out: ThreecxCall[] = [];
  for (const r of rows.slice(1)) {
    const rawTime = [get(r, "date"), get(r, "time")].filter(Boolean).join(" ");
    const time = toIso(rawTime); const from = get(r, "from") ?? null; const to = get(r, "to") ?? null;
    if (!time && !from && !to && !get(r, "client")) continue;
    const client = get(r, "client") ?? null;
    const key = [time ?? rawTime, client ?? from ?? "", to ?? "", get(r, "agent") ?? ""].join("|");
    if (seen.has(key)) continue; seen.add(key);
    const direction = get(r, "direction") ?? null;
    const outgoing = /out|исход/i.test(direction ?? "");
    out.push({ call_key: key, call_time: time, direction, from_number: from ?? client, to_number: to, phone_key: phoneKey(client ?? (outgoing ? to : from)), agent: get(r, "agent") ?? get(r, "ext") ?? null, status: get(r, "status") ?? null, duration_sec: toSeconds(get(r, "duration")), talk_sec: toSeconds(get(r, "talk")) });
  }
  return out;
}

export function isMissed(c: Pick<ThreecxCall, "status" | "talk_sec">): boolean {
  if (/miss|unanswer|no answer|пропущ|не отвеч|без ответа|abandon/i.test(c.status ?? "")) return true;
  if (/answer|отвеч|принят/i.test(c.status ?? "")) return false;
  return c.talk_sec === 0;
}
