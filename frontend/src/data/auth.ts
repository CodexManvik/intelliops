/* The operator's token, entered at sign-in and kept for this tab only. Nothing
   secret is built into the console (issue #60). */

const TOKEN = "intelliops.token";
const ACTOR = "intelliops.actor";

/** Fired when the platform refuses a request for want of a token. */
export const SIGN_IN_NEEDED = "intelliops:sign-in-needed";

function read(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export const authToken = () => read(TOKEN);

/** Who the token belongs to, as the platform reported it at sign-in. */
export const signedInActor = () => read(ACTOR);

export function authHeaders(base: Record<string, string> = {}): Record<string, string> {
  const token = authToken();
  return token ? { ...base, Authorization: `Bearer ${token}` } : base;
}

export function refused(status: number) {
  if (status === 401) window.dispatchEvent(new Event(SIGN_IN_NEEDED));
}

/** Check a token against the platform and keep it. Returns the actor, if any. */
export async function signIn(baseUrl: string, token: string): Promise<string | null> {
  const r = await fetch(`${baseUrl}/whoami`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401) throw new Error("That token is not recognised.");
  if (!r.ok) throw new Error(`The platform answered ${r.status}.`);
  const { actor } = (await r.json()) as { actor: string | null };
  sessionStorage.setItem(TOKEN, token);
  if (actor) sessionStorage.setItem(ACTOR, actor);
  else sessionStorage.removeItem(ACTOR);
  return actor;
}
