import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/threecx-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { syncThreecx } = await import("@/lib/threecx-sync.server");
        try { return Response.json(await syncThreecx(supabaseAdmin)); }
        catch { return Response.json({ ok: false }); }
      },
    },
  },
});
