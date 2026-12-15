import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../lib/auth-context";
import { Mail, BadgeCheck, Lock, Shield, Loader2 } from "lucide-react";

// Where an invited person lands from their personal link:
//   <app url>/#/activate?token=...
export default function Activate() {
  const { activate } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const inviteToken = params.get("token") ?? "";

  const [employeeId, setEmployeeId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setLoading(true);
    try {
      await activate(inviteToken, employeeId, email, password);
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4" style={{ position: "relative", zIndex: 1 }}>
      <div className="w-full max-w-md" style={{ position: "relative", zIndex: 2 }}>
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-5"
            style={{
              background: "linear-gradient(135deg, rgba(99,102,241,0.2), rgba(139,92,246,0.2))",
              border: "1px solid rgba(99,102,241,0.3)",
            }}
          >
            <Shield className="w-8 h-8 text-indigo-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2" style={{ fontFamily: "var(--font-display)" }}>
            Welcome to NSO Tracker
          </h1>
          <p className="text-sm text-gray-500">Confirm your details and choose a password.</p>
        </div>

        {!inviteToken ? (
          <div className="glass-card-static p-8 text-center">
            <p className="text-sm text-gray-300 mb-4">
              This page needs the personal invite link your administrator sent you.
            </p>
            <Link to="/login" className="btn-ghost text-sm">
              Already set a password? Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="glass-card-static p-8 space-y-5">
            <div>
              <label className="input-label">Employee ID</label>
              <div className="relative">
                <BadgeCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  autoComplete="username"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>
            <div>
              <label className="input-label">Corporate Email</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="email"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="input-label">Create password (at least 10 characters)</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="input-label">Confirm password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="password"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>
            </div>

            {error && <p className="text-sm text-red-400 text-center">{error}</p>}

            <button
              type="submit"
              className="btn-primary w-full"
              disabled={loading || !employeeId || !email || !password || !confirm}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create password & enter"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
