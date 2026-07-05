import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authMember, jsonError } from "@/lib/server";

export const runtime = "nodejs";

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const me = await authMember(req);
  if (!me) return jsonError("Ogiltig medlemstoken.", 401);

  const db = supabaseAdmin();
  const { data: settlement } = await db
    .from("split_settlements")
    .select("id, group_id")
    .eq("id", id)
    .maybeSingle();
  if (!settlement || settlement.group_id !== me.group_id) {
    return jsonError("Betalningen hittades inte.", 404);
  }

  const { error } = await db.from("split_settlements").delete().eq("id", id);
  if (error) return jsonError(error.message, 500);
  return Response.json({ ok: true });
}
