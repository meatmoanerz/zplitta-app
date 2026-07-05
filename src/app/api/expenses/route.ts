import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authMember, jsonError } from "@/lib/server";

export const runtime = "nodejs";

interface ShareInput {
  member_id: string;
  share_amount: number;
}

/** POST { description, amount, paid_by, date, shares: [{member_id, share_amount}] } */
export async function POST(req: Request) {
  const me = await authMember(req);
  if (!me) return jsonError("Ogiltig medlemstoken.", 401);

  let body: {
    description?: string;
    amount?: number;
    paid_by?: string;
    date?: string;
    shares?: ShareInput[];
  };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }

  const description = body.description?.trim();
  const amount = Math.round(Number(body.amount) * 100) / 100;
  const paidBy = body.paid_by;
  const date = body.date || new Date().toISOString().slice(0, 10);
  const shares = (body.shares ?? []).filter((s) => s.share_amount > 0);

  if (!description) return jsonError("Beskrivning krävs.");
  if (!Number.isFinite(amount) || amount <= 0) return jsonError("Beloppet måste vara större än 0.");
  if (!paidBy) return jsonError("Ange vem som betalade.");
  if (shares.length === 0) return jsonError("Minst en person måste vara med i uppdelningen.");

  const sum = Math.round(shares.reduce((a, s) => a + Number(s.share_amount), 0) * 100) / 100;
  if (Math.abs(sum - amount) > 0.02) {
    return jsonError(`Andelarna (${sum}) matchar inte totalbeloppet (${amount}).`);
  }

  const db = supabaseAdmin();

  // Verifiera att betalare + alla andels-medlemmar tillhör samma grupp som mig
  const ids = Array.from(new Set([paidBy, ...shares.map((s) => s.member_id)]));
  const { data: valid } = await db
    .from("split_members")
    .select("id")
    .eq("group_id", me.group_id)
    .in("id", ids);
  if ((valid ?? []).length !== ids.length) {
    return jsonError("Ogiltiga medlemmar för den här gruppen.");
  }

  const { data: expense, error: eErr } = await db
    .from("split_expenses")
    .insert({
      group_id: me.group_id,
      paid_by: paidBy,
      description,
      amount,
      date,
      created_by: me.id,
    })
    .select("id")
    .single();
  if (eErr) return jsonError(eErr.message, 500);

  const { error: sErr } = await db.from("split_expense_shares").insert(
    shares.map((s) => ({
      expense_id: expense.id,
      member_id: s.member_id,
      share_amount: Math.round(Number(s.share_amount) * 100) / 100,
    }))
  );
  if (sErr) {
    await db.from("split_expenses").delete().eq("id", expense.id);
    return jsonError(sErr.message, 500);
  }

  return Response.json({ id: expense.id });
}
