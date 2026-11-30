import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle, ChevronDown, Download, Link2, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { ALTEGIO_HISTORY_FROM, ALTEGIO_WEBHOOK_URL, ALTEGIO_KINDS } from "@/lib/altegio";
import { BRANCHES } from "@/lib/crm";
import { altegioBranchChoices, toggleAltegioBranch } from "@/lib/altegio-branches";
import { manageAltegio } from "@/lib/altegio.functions";
import { altegioDataQ } from "./altegio-data";

export function AltegioSettings({ data }: { data: Awaited<ReturnType<NonNullable<typeof altegioDataQ.queryFn>>> }) {
  const qc = useQueryClient();
  const run = useServerFn(manageAltegio);
  const [from, setFrom] = useState(ALTEGIO_HISTORY_FROM);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => () => { active.current = false; }, []);
  async function act(action: "check" | "discover" | "catalogs" | "webhook" | "history", jobId?: string) {
    if (busy) return;
    setBusy(true); setMessage(""); setError(""); active.current = true;
    try {
      let id = jobId;
      do {
        const result = await run({ data: { action, from, ...(id ? { jobId: id } : {}) } });
        setMessage(result.message);
        await qc.invalidateQueries({ queryKey: ["altegio-data"] });
        if (!result.job || result.job.status !== "running" || result.job.lease_until) break;
        id = result.job.id;
      } while (action === "history" && active.current);
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось подключить Altegio."); }
    finally { active.current = false; setBusy(false); }
  }
  async function save(table: "altegio_locations" | "altegio_staff" | "altegio_users" | "altegio_categories", key: number, value: string, location?: number) {
    setError(""); setBusy(true);
    try {
      const q = table === "altegio_locations" ? supabase.from(table).update({ branch_code: value || null }).eq("location_id", key)
        : table === "altegio_staff" ? supabase.from(table).update({ doctor_id: value || null, manual: true }).eq("staff_id", key).eq("location_id", location ?? 0)
        : table === "altegio_users" ? supabase.from(table).update({ employee_email: value || null, manual: true }).eq("user_id", key)
        : supabase.from(table).update({ kind: value || null }).eq("category_id", key);
      const result = await q;
      if (result.error) throw new Error("Не удалось сохранить соответствие.");
      await qc.invalidateQueries({ queryKey: ["altegio-data"] });
      setMessage("Соответствие сохранено.");
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось сохранить."); }
    finally { setBusy(false); }
  }
  async function saveBranches(locationId: number, patch: { branch_codes: string[]; branch_code: string | null }) {
    if (busy) return;
    setError(""); setMessage(""); setBusy(true);
    try {
      const result = await supabase.from("altegio_locations").update(patch).eq("location_id", locationId).select("location_id,branch_codes,branch_code").single();
      if (result.error || !result.data) throw new Error("Не удалось сохранить филиалы.");
      await qc.invalidateQueries({ queryKey: ["altegio-data"] });
      setMessage("Филиалы сохранены.");
    } catch (e) { setError(e instanceof Error ? e.message : "Не удалось сохранить филиалы."); }
    finally { setBusy(false); }
  }
  const sel = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
  const job = data.job;
  return <div className="space-y-8">
    <section className="space-y-4 border-b pb-6"><h2 className="font-display text-xl font-bold">Подключение Altegio</h2>
      <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => act("check")}><CheckCircle className="size-4" />Проверить подключение</Button><Button variant="outline" disabled={busy} onClick={() => act("discover")}><RefreshCw className="size-4" />Найти мои филиалы</Button></div>
      <p className="text-sm text-muted-foreground">Последнее событие: {data.events[0] ? new Date(data.events[0].received_at).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" }) : "ещё не получено"}</p>
      <code className="block max-w-full break-all text-xs">{ALTEGIO_WEBHOOK_URL}</code><Button variant="outline" disabled={busy} onClick={() => act("webhook")}><Link2 className="size-4" />Зарегистрировать вебхук</Button>
      {message && <p role="status" className="text-sm text-primary">{message}</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
    <section className="space-y-4 border-b pb-6"><h2 className="font-display text-xl font-bold">Филиалы</h2>{!data.locations.length && <p className="text-sm text-muted-foreground">Филиалы пока не найдены.</p>}{data.locations.map(l => {
      const choices = altegioBranchChoices(l.branch_codes, l.branch_code);
      return <div key={l.location_id} className="grid min-w-0 items-center gap-3 md:grid-cols-2"><span className="text-sm">{l.title} · #{l.location_id}</span><Popover><PopoverTrigger asChild><Button variant="outline" aria-label={`Филиалы CRM для ${l.location_id}`} className="h-auto min-h-10 w-full justify-between whitespace-normal text-left" disabled={busy}><span>{choices.length ? choices.map(code => BRANCHES.find(b => b.code === code)?.name).join(" · ") : "Не привязан"}</span><ChevronDown className="size-4 shrink-0" /></Button></PopoverTrigger><PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-1 p-2">{BRANCHES.map(b => <div key={b.code} className="flex items-center gap-3 rounded-md px-2 py-2"><label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm"><Checkbox checked={choices.includes(b.code)} disabled={busy} onCheckedChange={() => saveBranches(l.location_id, toggleAltegioBranch(choices, l.branch_code, b.code))} />{b.name}</label>{choices.includes(b.code) && <Button variant="ghost" size="icon" disabled={busy} aria-label={`Основной филиал: ${b.name}`} aria-pressed={l.branch_code === b.code} title={l.branch_code === b.code ? "Основной филиал" : "Сделать основным"} onClick={() => saveBranches(l.location_id, { branch_codes: choices, branch_code: b.code })}><Star className={l.branch_code === b.code ? "size-4 fill-primary text-primary" : "size-4 text-muted-foreground"} /></Button>}</div>)}</PopoverContent></Popover></div>;
    })}</section>
    <section className="space-y-4 border-b pb-6"><h2 className="font-display text-xl font-bold">Загрузка истории</h2><div className="flex flex-wrap items-end gap-3"><label className="space-y-1 text-sm">С даты<Input type="date" value={from} disabled={busy} onChange={e => setFrom(e.target.value)} /></label><Button disabled={busy || !data.locations.some(l => l.branch_code)} onClick={() => act("history")}><Download className="size-4" />{busy ? "Загрузка…" : "Загрузить историю"}</Button>{job && job.status !== "done" && <Button variant="outline" disabled={busy} onClick={() => act("history", job.id)}>Продолжить</Button>}{busy && <Button variant="outline" onClick={() => { active.current = false; }}>Остановить после порции</Button>}</div>{job && <div className="space-y-2 text-sm"><p>{job.status === "done" ? "Завершено" : job.status === "error" ? "Остановлено" : "В процессе"} · Филиал {Math.min(job.loc_index + 1, job.location_ids.length)} из {job.location_ids.length} · Страница {job.page}</p><p>Записей обработано: {job.imported} · API-запросов: {job.api_calls}</p>{job.error && <p className="text-destructive">{job.error}</p>}</div>}</section>
    <section className="space-y-4 border-b pb-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-xl font-bold">Категории услуг</h2><Button variant="outline" disabled={busy} onClick={() => act("catalogs")}><RefreshCw className="size-4" />Обновить справочники</Button></div>{!data.categories.length && <p className="text-sm text-muted-foreground">Категории пока не загружены.</p>}{data.categories.map(c => <div key={c.category_id} className="grid items-center gap-3 md:grid-cols-2"><span className="text-sm">{c.title} · #{c.category_id}</span><select aria-label={`Категория ${c.category_id}`} className={sel} disabled={busy} value={c.kind ?? ""} onChange={e => save("altegio_categories", c.category_id, e.target.value)}><option value="">По направлению филиала</option>{Object.entries(ALTEGIO_KINDS).map(([key, title]) => <option key={key} value={key}>{title}</option>)}</select></div>)}</section>
    <section className="space-y-4 border-b pb-6"><h2 className="font-display text-xl font-bold">Врачи</h2>{!data.staff.length && <p className="text-sm text-muted-foreground">Врачи появятся после загрузки записей.</p>}{data.staff.map(s => <div key={`${s.location_id}:${s.staff_id}`} className="grid items-center gap-3 md:grid-cols-2"><span className="text-sm">{s.name} · #{s.staff_id}</span><select aria-label={`Врач ${s.staff_id}`} className={sel} disabled={busy} value={s.doctor_id ?? ""} onChange={e => save("altegio_staff", s.staff_id, e.target.value, s.location_id)}><option value="">Не сопоставлен</option>{data.doctors.map(d => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select></div>)}</section>
    <section className="space-y-4"><h2 className="font-display text-xl font-bold">Кто создал запись</h2>{!data.users.length && <p className="text-sm text-muted-foreground">Сотрудники пока не загружены.</p>}{data.users.map(u => <div key={u.user_id} className="grid items-center gap-3 md:grid-cols-2"><span className="text-sm">{u.name} · #{u.user_id}</span><select aria-label={`Сотрудник ${u.user_id}`} className={sel} disabled={busy} value={u.employee_email ?? ""} onChange={e => save("altegio_users", u.user_id, e.target.value)}><option value="">Не сопоставлен</option>{data.employees.map(e => <option key={e.email} value={e.email}>{e.full_name || e.email}</option>)}</select></div>)}</section>
  </div>;
}