import { useEffect, useState, type FormEvent } from "react";
import { SIGN_IN_NEEDED, signIn } from "../data/auth";

const GOV = import.meta.env.VITE_GOV_URL ?? "http://localhost:8005";

/* Appears only when the platform runs with token auth and refuses a request. */
export function SignIn() {
  const [needed, setNeeded] = useState(false);
  const [token, setToken] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const ask = () => setNeeded(true);
    window.addEventListener(SIGN_IN_NEEDED, ask);
    return () => window.removeEventListener(SIGN_IN_NEEDED, ask);
  }, []);

  if (!needed) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem("");
    try {
      await signIn(GOV, token.trim());
      // Everything loaded so far was refused; start again with the token.
      window.location.reload();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Sign-in failed.");
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sign-in-title" className="fixed inset-0 z-50 grid place-items-center bg-ground/90 p-4 backdrop-blur-xl">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-lg border border-line-strong bg-surface-2 p-5">
        <h2 id="sign-in-title" className="text-[15px] font-semibold text-ink">Sign in</h2>
        <p className="text-[13px] text-ink-2">This platform requires an access token. It is kept in this tab only.</p>
        <input
          type="password"
          autoFocus
          autoComplete="off"
          aria-label="Access token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="w-full rounded-md border border-line-strong bg-ground px-3 py-2 text-[13px] text-ink"
        />
        {problem && <p className="text-[13px] text-sev-warn">{problem}</p>}
        <button type="submit" disabled={!token.trim()} className="w-full rounded-md border border-line-strong px-3 py-2 text-[13px] font-medium text-ink disabled:opacity-50">
          Sign in
        </button>
      </form>
    </div>
  );
}
