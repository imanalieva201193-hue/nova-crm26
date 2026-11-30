import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCsv, rowsToCalls, sheetCsvUrl } from "./threecx";

export async function syncThreecx(db: SupabaseClient, link?: string) {
  const settings = await db.from("threecx_settings").select("sheet_url").eq("id", 1).maybeSingle();
  const url = link ?? settings.data?.sheet_url;
  if (!url) return { ok: false, message: "Сначала вставьте ссылку на Google Таблицу." };
  const csv = sheetCsvUrl(url);
  const save = (patch: Record<string, unknown>) => db.from("threecx_settings").upsert({ id: 1, sheet_url: url, updated_at: new Date().toISOString(), ...patch });
  if (!csv) { return { ok: false, message: "Это не похоже на ссылку Google Таблицы." }; }
  const res = await fetch(csv, { redirect: "follow" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.includes("csv")) {
    const message = "Таблица закрыта. В Google Таблице: «Настройки доступа» → «Все, у кого есть ссылка» → «Читатель».";
    await save({ last_sync_at: new Date().toISOString(), last_status: "error", last_error: message });
    return { ok: false, message };
  }
  const calls = rowsToCalls(parseCsv(await res.text()));
  for (let i = 0; i < calls.length; i += 500) {
    const r = await db.from("threecx_calls").upsert(calls.slice(i, i + 500).map(c => ({ ...c, synced_at: new Date().toISOString() })), { onConflict: "call_key" });
    if (r.error) throw new Error("Не удалось сохранить звонки.");
  }
  const total = await db.from("threecx_calls").select("call_key", { count: "exact", head: true });
  await save({ last_sync_at: new Date().toISOString(), last_status: "ok", last_error: null, rows_total: total.count ?? 0 });
  return { ok: true, message: `Синхронизировано строк: ${calls.length}. Всего звонков в CRM: ${total.count ?? 0}.` };
}
