import { useState } from "react";
import { useAction } from "convex/react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { KeyRound, Loader2 } from "lucide-react";

export default function ChangePassword() {
  const { token, user, logout } = useAuth();
  const changePassword = useAction(api.passwordAuth.changePassword);
  const navigate = useNavigate();
  const forced = !!user?.mustChangePassword;

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (next !== confirm) {
      setError("The new passwords don't match.");
      return;
    }
    if (!token) return;
    setLoading(true);
    try {
      const res = await changePassword({ token, currentPassword: current, newPassword: next });
      if (!res.success) {
        setError(res.error);
        return;
      }
      navigate("/dashboard", { replace: true });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4" style={{ position: "relative", zIndex: 1 }}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
            style={{ background: "rgba(99,102,241,0.15)", border: "1px solid rgba(99,102,241,0.3)" }}
          >
            <KeyRound className="w-7 h-7 text-indigo-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
            {forced ? "Set your own password" : "Change password"}
          </h1>
          <p className="text-sm text-gray-500">
            {forced
              ? "You signed in with a temporary password. Choose a new one to continue."
              : "Other devices will be signed out."}
          </p>
        </div>

        <form onSubmit={submit} className="glass-card-static p-8 space-y-4">
          <div>
            <label className="input-label">{forced ? "Temporary password" : "Current password"}</label>
            <input
              type="password"
              className="input-field"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="input-label">New password (at least 10 characters)</label>
            <input
              type="password"
              className="input-field"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="input-label">Confirm new password</label>
            <input
              type="password"
              className="input-field"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </div>

          {error && <p className="text-sm text-red-400 text-center">{error}</p>}

          <button type="submit" className="btn-primary w-full" disabled={loading || !current || !next || !confirm}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save password"}
          </button>

          {forced ? (
            <button type="button" className="btn-ghost w-full text-sm" onClick={() => logout()}>
              Sign out
            </button>
          ) : (
            <Link to="/dashboard" className="btn-ghost w-full text-sm block text-center">
              Cancel
            </Link>
          )}
        </form>
      </div>
    </div>
  );
}
