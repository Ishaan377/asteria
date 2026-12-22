"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

export type AuthState = { error?: string; ok?: string; /** What was typed, so a failed try doesn't wipe the form. Never the password. */ email?: string; name?: string };

function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "That email and password don't match. Check them and try again.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("password")) return "Use a password with at least 6 characters.";
  if (m.includes("anonymous")) return "Guest mode is switched off on the server. Create an account instead.";
  if (m.includes("validate email") || (m.includes("email address") && m.includes("invalid"))) return "That email address doesn't look right. Check it and try again.";
  if (m.includes("reauthentication")) return "Sign out, sign back in, and then change it.";
  if (m.includes("rate")) return "Too many attempts. Wait a minute and try again.";
  return message;
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendly(error.message), email };
  redirect(safeNext(String(form.get("next") ?? "")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const displayName = String(form.get("displayName") ?? "").trim().slice(0, 40);
  const typed = { email, name: displayName };
  if (!email || !password) return { error: "Enter an email and a password.", ...typed };
  if (password.length < 6) return { error: "Use a password with at least 6 characters.", ...typed };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
  if (error) return { error: friendly(error.message), ...typed };
  if (!data.session) return { ok: "Check your inbox to confirm your email, then sign in." };
  redirect(safeNext(String(form.get("next") ?? "")));
}

/** Opens a guest session from here. The page tries `enterAsGuest` first; this is what works without it. */
export async function continueAsGuest(form: FormData): Promise<void> {
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.signInAnonymously();
  if (error) redirect(`/login?mode=signup&error=${encodeURIComponent(/rate/i.test(error.message) ? "A lot of guests just came in. Make an account with an email instead, it's just as quick." : friendly(error.message))}`);
  redirect(safeNext(String(form.get("next") ?? "")));
}

/**
 * Takes over a guest session the student's own browser opened. The auth server allows 30 new guests an hour from
 * one address, and opened from here a whole class would count as one. Returns only if the session can't be used.
 */
export async function enterAsGuest(accessToken: string, refreshToken: string, next: string): Promise<void> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser(String(accessToken));
  if (!data.user?.is_anonymous) return;
  const { error } = await supabase.auth.setSession({ access_token: String(accessToken), refresh_token: String(refreshToken) });
  if (!error) redirect(safeNext(String(next)));
}

export async function upgradeGuest(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const name = String(form.get("displayName") ?? "").trim().slice(0, 40);
  if (!email || password.length < 6) return { error: "Enter an email and a password with at least 6 characters.", email, name };
  const supabase = await createServerSupabase();
  // Two steps, as Supabase asks: the email makes a guest a real account, and only an account can have a password.
  const { data, error } = await supabase.auth.updateUser({ email });
  if (error) return { error: friendly(error.message), email, name };
  if (data.user.is_anonymous) return { ok: "Check your inbox to confirm your email, then set a password here." };
  const { error: noPassword } = await supabase.auth.updateUser({ password });
  await supabase.from("profiles").update({ display_name: name || "Student" }).eq("id", data.user.id);
  revalidatePath("/app", "layout");
  // The account exists by now, so this is said on the page they land on, next to where a password can be set.
  return { ok: noPassword ? "Your email is saved, but the password isn't. Set one under Change password before you sign out." : "Saved. Your guest work now belongs to this account." };
}

export async function saveName(_: AuthState, form: FormData): Promise<AuthState> {
  const name = String(form.get("displayName") ?? "").trim().slice(0, 40);
  if (!name) return { error: "Enter a name." };
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login?next=/app/account");
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", data.user.id);
  if (error) return { error: "Couldn't save that just now. Try again." };
  revalidatePath("/app", "layout");
  return { ok: "Saved." };
}

export async function changePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 6) return { error: "Use a password with at least 6 characters." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { error: /different/i.test(error.message) ? "That's the password you have now. Pick a new one." : friendly(error.message) } : { ok: "Password changed." };
}

/** Removes the account and everything in it. The id only ever comes from the asker's own verified session. */
export async function deleteAccount(): Promise<AuthState> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const admin = createAdminSupabase();
  const [{ data: maps }, { data: files }] = await Promise.all([
    supabase.from("maps").select("id"),
    supabase.from("materials").select("storage_path").not("storage_path", "is", null),
  ]);
  if (files?.length) await supabase.storage.from("materials").remove(files.map((f) => f.storage_path as string));
  // Saved AI answers are kept by map, not by person, so they go first. Every other row goes with the account.
  await Promise.all((maps ?? []).map((m) => admin.from("ai_cache").delete().like("key", `%${m.id}%`)));
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) return { error: "Couldn't delete it just now. Nothing was removed, so try again." };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}
