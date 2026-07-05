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
  const { data: expense } = await db
    .from("split_expenses")
    .select("id, group_id")
    .eq("id", id)
    .maybeSingle();
  if (!expense || expense.group_id !== me.group_id) {
    return jsonError("Utgiften hittades inte.", 404);
  }

  const { error } = await db.from("split_expenses").delete().eq("id", id);
  if (error) return jsonError(error.message, 500);
  return Response.json({ ok: true });
}
