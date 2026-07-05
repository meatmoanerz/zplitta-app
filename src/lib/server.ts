import { supabaseAdmin } from "./supabaseAdmin";
import type { Expense, Settlement, Transfer } from "./types";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // utan 0/O, 1/I/L

export function generateInviteCode(len = 6): string {
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export interface AuthedMember {
  id: string;
  group_id: string;
  name: string;
}

/** Validerar medlemstoken (från header) och returnerar medlemmen, eller null. */
export async function authMember(req: Request): Promise<AuthedMember | null> {
  const token = req.headers.get("x-member-token");
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return null;
  const { data } = await supabaseAdmin()
    .from("split_members")
    .select("id, group_id, name")
    .eq("token", token)
    .eq("is_active", true)
    .maybeSingle();
  return data ?? null;
}

/** Netto per medlem: >0 = ska få pengar, <0 = är skyldig. */
export function computeBalances(
  memberIds: string[],
  expenses: Expense[],
  settlements: Settlement[]
): Record<string, number> {
  const bal: Record<string, number> = {};
  for (const id of memberIds) bal[id] = 0;
  for (const e of expenses) {
    bal[e.paid_by] = (bal[e.paid_by] ?? 0) + e.amount;
    for (const s of e.shares) {
      bal[s.member_id] = (bal[s.member_id] ?? 0) - s.share_amount;
    }
  }
  for (const s of settlements) {
    bal[s.from_member] = (bal[s.from_member] ?? 0) + s.amount;
    bal[s.to_member] = (bal[s.to_member] ?? 0) - s.amount;
  }
  for (const id of Object.keys(bal)) bal[id] = Math.round(bal[id] * 100) / 100;
  return bal;
}

/** Girig skuldförenkling: störst borgenär matchas mot störst gäldenär. */
export function simplifyDebts(balances: Record<string, number>): Transfer[] {
  const creditors = Object.entries(balances)
    .filter(([, v]) => v > 0.005)
    .map(([id, v]) => ({ id, v }));
  const debtors = Object.entries(balances)
    .filter(([, v]) => v < -0.005)
    .map(([id, v]) => ({ id, v: -v }));
  const transfers: Transfer[] = [];
  creditors.sort((a, b) => b.v - a.v);
  debtors.sort((a, b) => b.v - a.v);
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const pay = Math.min(creditors[ci].v, debtors[di].v);
    transfers.push({
      from_member: debtors[di].id,
      to_member: creditors[ci].id,
      amount: Math.round(pay * 100) / 100,
    });
    creditors[ci].v -= pay;
    debtors[di].v -= pay;
    if (creditors[ci].v < 0.005) ci++;
    if (debtors[di].v < 0.005) di++;
  }
  return transfers;
}

/** Verifierar valfri inloggning via Authorization: Bearer <jwt>. Returnerar user-id eller null. */
export async function authUser(req: Request): Promise<string | null> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const jwt = header.slice(7);
  const { data, error } = await supabaseAdmin().auth.getUser(jwt);
  if (error || !data.user) return null;
  return data.user.id;
}

export function jsonError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}
