import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authMember, computeBalances, jsonError, simplifyDebts } from "@/lib/server";
import type { Expense, Settlement } from "@/lib/types";

export const runtime = "nodejs";

/** GET → all data för gruppen. Kräver x-member-token som tillhör gruppen. */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const me = await authMember(req);
  if (!me || me.group_id !== id) return jsonError("Ogiltig medlemstoken.", 401);

  const db = supabaseAdmin();

  const [groupRes, membersRes, expensesRes, sharesRes, settlementsRes] =
    await Promise.all([
      db
        .from("split_groups")
        .select("id, name, currency, invite_code")
        .eq("id", id)
        .single(),
      db
        .from("split_members")
        .select("id, name, is_active")
        .eq("group_id", id)
        .order("created_at"),
      db
        .from("split_expenses")
        .select("id, paid_by, description, amount, date")
        .eq("group_id", id)
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
      db
        .from("split_expense_shares")
        .select("expense_id, member_id, share_amount, split_expenses!inner(group_id)")
        .eq("split_expenses.group_id", id),
      db
        .from("split_settlements")
        .select("id, from_member, to_member, amount, date")
        .eq("group_id", id)
        .order("date", { ascending: false }),
    ]);

  if (groupRes.error) return jsonError(groupRes.error.message, 500);

  const sharesByExpense = new Map<string, { member_id: string; share_amount: number }[]>();
  for (const s of sharesRes.data ?? []) {
    const list = sharesByExpense.get(s.expense_id) ?? [];
    list.push({ member_id: s.member_id, share_amount: Number(s.share_amount) });
    sharesByExpense.set(s.expense_id, list);
  }

  const expenses: Expense[] = (expensesRes.data ?? []).map((e) => ({
    id: e.id,
    paid_by: e.paid_by,
    description: e.description,
    amount: Number(e.amount),
    date: e.date,
    shares: sharesByExpense.get(e.id) ?? [],
  }));

  const settlements: Settlement[] = (settlementsRes.data ?? []).map((s) => ({
    id: s.id,
    from_member: s.from_member,
    to_member: s.to_member,
    amount: Number(s.amount),
    date: s.date,
  }));

  const members = membersRes.data ?? [];
  const balances = computeBalances(
    members.map((m) => m.id),
    expenses,
    settlements
  );

  return Response.json({
    group: groupRes.data,
    me: { id: me.id, name: me.name },
    members,
    expenses,
    settlements,
    balances,
    suggested: simplifyDebts(balances),
  });
}
