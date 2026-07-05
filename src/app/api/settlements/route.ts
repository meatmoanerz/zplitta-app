import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authMember, jsonError } from "@/lib/server";

export const runtime = "nodejs";

/** POST { from_member, to_member, amount, date? } → registrerar en betalning. */
export async function POST(req: Request) {
  const me = await authMember(req);
  if (!me) return jsonError("Ogiltig medlemstoken.", 401);

  let body: { from_member?: string; to_member?: string; amount?: number; date?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }

  const from = body.from_member;
  const to = body.to_member;
  const amount = Math.round(Number(body.amount) * 100) / 100;
  const date = body.date || new Date().toISOString().slice(0, 10);

  if (!from || !to || from === to) return jsonError("Ange två olika personer.");
  if (!Number.isFinite(amount) || amount <= 0) return jsonError("Beloppet måste vara större än 0.");

  const db = supabaseAdmin();
  const { data: valid } = await db
    .from("split_members")
    .select("id")
    .eq("group_id", me.group_id)
    .in("id", [from, to]);
  if ((valid ?? []).length !== 2) return jsonError("Ogiltiga medlemmar för den här gruppen.");

  const { data, error } = await db
    .from("split_settlements")
    .insert({ group_id: me.group_id, from_member: from, to_member: to, amount, date })
    .select("id")
    .single();
  if (error) return jsonError(error.message, 500);
  return Response.json({ id: data.id });
}
