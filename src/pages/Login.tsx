import { useState } from "react";
import { useAuth } from "../lib/auth-context";
import { useNavigate } from "react-router-dom";
import { Mail, ArrowRight, Shield, Loader2 } from "lucide-react";

export default function Login() {
  const { requestOtp, login } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestOtp(email);
      setStep("otp");
    } catch (err: any) {
      setError(err?.data || err?.message || "Access denied. Contact your admin.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, otp);
      navigate("/dashboard");
    } catch (err: any) {
      setError(err?.data || err?.message || "Invalid or expired code.");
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
            Prism Intelligence · New Store Operations
          </p>
        </div>

        {/* Login Card */}
        <div className="glass-card-static p-8 animate-in animate-in-delay-1">
          {step === "email" ? (
            <form onSubmit={handleRequestOtp}>
              <label className="input-label">Corporate Email</label>
              <div className="relative mb-6">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  id="login-email"
                  type="email"
                  className="input-field"
                  style={{ paddingLeft: "2.75rem" }}
                  placeholder="you@prismintelligence.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <button
                id="login-submit"
                type="submit"
                className="btn-primary w-full"
                disabled={loading || !email}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp}>
              <p className="text-sm text-gray-400 mb-5">
                A 6-digit code was sent to{" "}
                <span className="text-white font-medium">{email}</span>
              </p>
              <label className="input-label">Verification Code</label>
              <input
                id="login-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="input-field text-center text-2xl tracking-[0.5em] mb-6"
                style={{ fontFamily: "var(--font-mono)" }}
                placeholder="● ● ● ● ● ●"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                autoFocus
              />
              <button
                id="login-verify"
                type="submit"
                className="btn-primary w-full mb-3"
                disabled={loading || otp.length !== 6}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Verify & Sign In"
                )}
              </button>
              <button
                type="button"
                className="btn-ghost w-full text-sm"
                onClick={() => {
                  setStep("email");
                  setOtp("");
                  setError("");
                }}
              >
                Use a different email
              </button>
            </form>
          )}

          {error && (
            <p className="mt-4 text-sm text-red-400 text-center">{error}</p>
          )}
        </div>

        <p className="text-center text-xs text-gray-600 mt-6 animate-in animate-in-delay-2">
          Only authorized Prism employees can access this system.
        </p>
      </div>
    </div>
  );
}
