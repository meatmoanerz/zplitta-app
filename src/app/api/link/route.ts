import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { authUser, jsonError } from "@/lib/server";

export const runtime = "nodejs";

/**
 * POST (Bearer) { tokens: string[] } → kopplar medlemmarna bakom dessa tokens till kontot.
 * Skriver aldrig över en koppling till ett ANNAT konto.
 */
export async function POST(req: Request) {
  const userId = await authUser(req);
  if (!userId) return jsonError("Inloggning krävs.", 401);

  let body: { tokens?: string[] };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }
  const tokens = (body.tokens ?? [])
    .filter((t) => /^[0-9a-f-]{36}$/i.test(t))
    .slice(0, 50);
  if (tokens.length === 0) return Response.json({ linked: 0 });

  const { data, error } = await supabaseAdmin()
    .from("split_members")
    .update({ user_id: userId })
    .in("token", tokens)
    .is("user_id", null)
    .select("id");
  if (error) return jsonError(error.message, 500);

  // Räkna även redan-kopplade-till-mig som ok (idempotent anrop)
  return Response.json({ linked: (data ?? []).length });
}
