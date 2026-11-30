import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { syncThreecxSheet } from "@/lib/threecx.functions";
import { isMissed } from "@/lib/threecx";

export function ThreecxIntegration() {
  const sync = useServerFn(syncThreecxSheet);
  const qc = useQueryClient();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const status = useQuery({
    queryKey: ["threecx-status"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const [s, calls] = await Promise.all([
        supabase.from("threecx_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("threecx_calls").select("status,talk_sec,agent,phone_key").gte("call_time", since).limit(10000),
      ]);
      if (s.error) throw s.error; if (calls.error) throw calls.error;
      const rows = calls.data ?? [];
      const missed = rows.filter(isMissed).length;
      const agents = new Map<string, number>();
      for (const r of rows) if (r.agent) agents.set(r.agent, (agents.get(r.agent) ?? 0) + 1);
      return { settings: s.data, total: rows.length, missed, clients: new Set(rows.map(r => r.phone_key).filter(Boolean)).size, agents: [...agents].sort((a, b) => b[1] - a[1]).slice(0, 8) };
    },
  });
  useEffect(() => { if (status.data?.settings?.sheet_url && !link) setLink(status.data.settings.sheet_url); }, [status.data]);
  async function run() {
    setBusy(true);
    try {
      const r = await sync({ data: { link: link.trim() || undefined } });
      r.ok ? toast.success(r.message) : toast.error(r.message);
      await qc.invalidateQueries({ queryKey: ["threecx-status"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Не удалось синхронизировать."); }
    finally { setBusy(false); }
  }
  const s = status.data?.settings;
  return (
    <section className="space-y-3 border-b pb-6">
      <h2 className="font-display text-xl font-bold">3CX — звонки из Google Таблицы</h2>
      <p className="text-sm text-muted-foreground">Вставьте ссылку на таблицу (доступ «Все, у кого есть ссылка — читатель»). Данные обновляются автоматически каждый час.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" />
        <Button onClick={run} disabled={busy || !link.trim()} className="shrink-0"><RefreshCw className={busy ? "animate-spin" : ""} />Синхронизировать</Button>
      </div>
      {s && <div className="text-sm text-muted-foreground">Последняя синхронизация: {s.last_sync_at ? new Date(s.last_sync_at).toLocaleString("ru-RU") : "—"}{s.last_status === "error" && <span className="text-destructive"> · {s.last_error}</span>}</div>}
      {status.data && <div className="grid grid-cols-3 gap-3 text-sm">
        {[["Звонков за 30 дней", status.data.total], ["Пропущено", status.data.missed], ["Уникальных номеров", status.data.clients]].map(([l, v]) => <div key={l} className="rounded-md border p-3"><div className="text-muted-foreground">{l}</div><div className="text-2xl font-bold">{v}</div></div>)}
      </div>}
      {!!status.data?.agents.length && <div className="text-sm">По операторам: {status.data.agents.map(([a, n]) => `${a} — ${n}`).join(" · ")}</div>}
    </section>
  );
}
