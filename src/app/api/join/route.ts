import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { jsonError, normalizePhone } from "@/lib/server";

export const runtime = "nodejs";

/**
 * POST { code, memberName } → går med i gruppen.
 * Om namnet redan finns i gruppen "claimas" den medlemmen (samma person, ny enhet).
 * Tillitsmodell: alla med koden litar vi på — det är så gruppen fungerar utan login.
 */
export async function POST(req: Request) {
  let body: { code?: string; memberName?: string; phone?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }
  const code = body.code?.trim().toUpperCase();
  const memberName = body.memberName?.trim();
  if (!code || !memberName) return jsonError("Kod och namn krävs.");

  const db = supabaseAdmin();
  const phone = normalizePhone(body.phone);
  const { data: group } = await db
    .from("split_groups")
    .select("id, name, currency, invite_code")
    .eq("invite_code", code)
    .maybeSingle();
  if (!group) return jsonError("Ingen grupp hittades med den koden.", 404);

  // Finns medlemmen redan (case-insensitivt)? Claima i så fall.
  const { data: existing } = await db
    .from("split_members")
    .select("id, name, token, is_active")
    .eq("group_id", group.id)
    .ilike("name", memberName)
    .maybeSingle();

  if (existing) {
    const updates: { is_active?: boolean; phone?: string } = {};
    if (!existing.is_active) updates.is_active = true;
    if (phone) updates.phone = phone;
    if (Object.keys(updates).length > 0) {
      await db.from("split_members").update(updates).eq("id", existing.id);
    }
    return Response.json({
      group,
      member: { id: existing.id, name: existing.name },
      memberToken: existing.token,
      claimed: true,
    });
  }

  const { data: member, error } = await db
    .from("split_members")
    .insert({ group_id: group.id, name: memberName, phone })
    .select("id, name, token")
    .single();
  if (error) return jsonError(error.message, 500);

  return Response.json({
    group,
    member: { id: member.id, name: member.name },
    memberToken: member.token,
    claimed: false,
  });
}
