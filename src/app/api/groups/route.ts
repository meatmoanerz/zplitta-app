import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { generateInviteCode, jsonError, normalizePhone } from "@/lib/server";

export const runtime = "nodejs";

/** POST { groupName, memberName, currency? } → skapar grupp + första medlem. */
export async function POST(req: Request) {
  let body: { groupName?: string; memberName?: string; currency?: string; phone?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }
  const groupName = body.groupName?.trim();
  const memberName = body.memberName?.trim();
  const currency = (body.currency?.trim() || "SEK").toUpperCase().slice(0, 3);
  if (!groupName || !memberName) {
    return jsonError("Gruppnamn och ditt namn krävs.");
  }

  const db = supabaseAdmin();
  const phone = normalizePhone(body.phone);

  // Generera unik inbjudningskod (retry vid krock)
  let group: { id: string; name: string; currency: string; invite_code: string } | null = null;
  for (let attempt = 0; attempt < 5 && !group; attempt++) {
    const code = generateInviteCode();
    const { data, error } = await db
      .from("split_groups")
      .insert({ name: groupName, currency, invite_code: code })
      .select("id, name, currency, invite_code")
      .single();
    if (!error) group = data;
    else if (!error.message.includes("duplicate")) return jsonError(error.message, 500);
  }
  if (!group) return jsonError("Kunde inte skapa grupp, försök igen.", 500);

  const { data: member, error: mErr } = await db
    .from("split_members")
    .insert({ group_id: group.id, name: memberName, phone })
    .select("id, name, token")
    .single();
  if (mErr) return jsonError(mErr.message, 500);

  return Response.json({
    group,
    member: { id: member.id, name: member.name },
    memberToken: member.token,
  });
}
