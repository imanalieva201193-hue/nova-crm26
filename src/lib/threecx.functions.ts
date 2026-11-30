import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const input = z.object({ link: z.string().trim().url().max(500).optional() });

export const syncThreecxSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: z.infer<typeof input>) => input.parse(v))
  .handler(async ({ data, context }) => {
    const email = typeof context.claims.email === "string" ? context.claims.email : "";
    const emp = await context.supabase.from("employees").select("role").ilike("email", email).eq("active", true).maybeSingle();
    if (emp.error || !["commercial_director", "rop"].includes(emp.data?.role ?? "")) throw new Error("Синхронизация 3CX доступна только руководителям.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncThreecx } = await import("./threecx-sync.server");
    return syncThreecx(supabaseAdmin, data.link);
  });
