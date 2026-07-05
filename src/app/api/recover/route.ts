import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { jsonError, normalizePhone } from "@/lib/server";

export const runtime = "nodejs";

/**
 * POST { phone, name } → alla aktiva medlemskap där telefon + namn matchar,
 * inkl. medlemstoken så enheten kan återfå åtkomst.
 * Tillitsmodell: nummer + namn räcker (samma nivå som inbjudningskoden).
 */
export async function POST(req: Request) {
  let body: { phone?: string; name?: string };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }

  const phone = normalizePhone(body.phone);
  const name = body.name?.trim();
  if (!phone) return jsonError("Ogiltigt telefonnummer.");
  if (!name) return jsonError("Namn krävs.");

  const { data, error } = await supabaseAdmin()
    .from("split_members")
    .select("name, token, split_groups!inner(id, name)")
    .eq("phone", phone)
    .ilike("name", name)
    .eq("is_active", true);
  if (error) return jsonError(error.message, 500);

  const memberships = (data ?? []).map((m) => {
    const g = m.split_groups as unknown as { id: string; name: string };
    return {
      groupId: g.id,
      groupName: g.name,
      memberToken: m.token as string,
      memberName: m.name as string,
    };
  });

  return Response.json({ memberships });
}
