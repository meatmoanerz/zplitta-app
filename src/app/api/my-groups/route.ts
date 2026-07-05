import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authUser, jsonError } from "@/lib/server";

export const runtime = "nodejs";

/** GET (Bearer) → alla medlemskap kopplade till kontot, inkl. medlemstoken för localStorage. */
export async function GET(req: Request) {
  const userId = await authUser(req);
  if (!userId) return jsonError("Inloggning krävs.", 401);

  const { data, error } = await supabaseAdmin()
    .from("split_members")
    .select("name, token, is_active, split_groups!inner(id, name)")
    .eq("user_id", userId)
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
