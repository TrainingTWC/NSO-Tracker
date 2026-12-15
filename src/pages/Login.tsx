import { useState } from "react";
import { useAuth } from "../lib/auth-context";
import { useNavigate } from "react-router-dom";
import { Mail, BadgeCheck, Lock, ArrowRight, Shield, Loader2 } from "lucide-react";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [employeeId, setEmployeeId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(employeeId, email, password);
      navigate("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center p-4" style={{ position: "relative", zIndex: 1 }}>
      {/* Ambient glow orbs */}
      <div
        className="absolute rounded-full opacity-20 blur-[120px]"
        style={{
          width: 400,
          height: 400,
          top: "15%",
          left: "20%",
          background: "radial-gradient(circle, #6366F1, transparent)",
        }}
      />
      <div
        className="absolute rounded-full opacity-15 blur-[100px]"
        style={{
          width: 300,
          height: 300,
          bottom: "20%",
          right: "15%",
          background: "radial-gradient(circle, #8B5CF6, transparent)",
        }}
      />

      <div className="w-full max-w-md" style={{ position: "relative", zIndex: 2 }}>
        {/* Logo & Title */}
        <div className="text-center mb-10 animate-in">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-5"
            style={{
              background: "linear-gradient(135deg, rgba(99,102,241,0.2), rgba(139,92,246,0.2))",
              border: "1px solid rgba(99,102,241,0.3)",
            }}
          >
            <Shield className="w-8 h-8 text-indigo-400" />
          </div>
          <h1
            className="text-3xl font-bold text-white mb-2"
            style={{ fontFamily: "var(--font-display)" }}
          >
            NSO Tracker
          </h1>
          <p className="text-sm text-gray-500">
            Third Wave Coffee · New Store Operations
          </p>
        </div>

        {/* Login Card */}
        <div className="glass-card-static p-8 animate-in animate-in-delay-1">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="input-label">Employee ID</label>
              <div className="relative">
                <BadgeCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  id="login-employee-id"
                  type="text"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  placeholder="EMP001"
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
                  id="login-email"
                  type="email"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  placeholder="you@thirdwavecoffee.in"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label className="input-label">Password</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  id="login-password"
                  type="password"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <button
              id="login-submit"
              type="submit"
              className="btn-primary w-full"
              disabled={loading || !employeeId || !email || !password}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Sign In
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {error && <p className="mt-4 text-sm text-red-400 text-center">{error}</p>}
        </div>

        <p className="text-center text-xs text-gray-600 mt-6 animate-in animate-in-delay-2">
          Access is by invitation only. New here? Use the personal link your administrator sent you.
        </p>
      </div>
    </div>
  );
}
