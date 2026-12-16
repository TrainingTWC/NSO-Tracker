import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, IdCard, KeyRound, Mail } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Input } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { ThemeToggle } from "../components/ui/ThemeToggle";

const LIFECYCLE = [
  "Pipeline and deal approvals",
  "Agreement, ops approval and construction",
  "Handover ready",
  "Opened, then locked",
];

function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="sb-mark"
      aria-hidden="true"
      style={{ width: size, height: size, borderRadius: 10, fontSize: size * 0.4 }}
    >
      N
    </span>
  );
}

const RESEND_SECONDS = 60;

export default function Login() {
  const { requestCode, verifyCode } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<"details" | "code">("details");
  const [employeeId, setEmployeeId] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestCode(employeeId.trim(), email.trim());
      setStep("code");
      setCode("");
      setCooldown(RESEND_SECONDS);
    } catch {
      setError("Couldn't send the code. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await verifyCode(employeeId.trim(), email.trim(), code);
      navigate("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sign in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const backToDetails = () => {
    setStep("details");
    setCode("");
    setError("");
  };

  return (
    <div className="flex flex-col min-[900px]:flex-row min-h-dvh" style={{ background: "var(--bg)", position: "relative", zIndex: 1 }}>
      {/* Brand panel: full height from 900px, compact header below */}
      <aside
        className="hidden min-[900px]:flex min-[900px]:flex-col min-[900px]:justify-between"
        style={{ flex: "1 1 460px", background: "#1A1512", color: "#D9CFC6", padding: "48px 56px" }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <BrandMark />
            <div>
              <div style={{ color: "#FFFFFF", fontWeight: 700, fontFamily: "var(--font-display)", fontSize: 18 }}>NSO Tracker</div>
              <div style={{ color: "#9C8F84", fontSize: 11, letterSpacing: ".08em", textTransform: "uppercase" }}>
                Third Wave Coffee · internal
              </div>
            </div>
          </div>
          <p
            style={{
              color: "#FFFFFF",
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              fontSize: 44,
              lineHeight: "48px",
              letterSpacing: "-0.02em",
              margin: "96px 0 40px",
              maxWidth: 520,
            }}
          >
            Every new café, from first site visit to opening day.
          </p>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            {LIFECYCLE.map((line, i) => {
              const last = i === LIFECYCLE.length - 1;
              return (
                <li key={line} style={{ display: "flex", alignItems: "center", gap: 12, color: last ? "#E8A25C" : "#C9BDB2", fontWeight: last ? 600 : 400 }}>
                  <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: "50%", background: last ? "#E8A25C" : "#6E625A", flex: "none" }} />
                  {line}
                </li>
              );
            })}
          </ul>
        </div>
        <p style={{ color: "#9C8F84", fontSize: 13, margin: 0 }}>Access is by invitation. Sign in with a code we email you.</p>
      </aside>

      <div className="flex min-[900px]:hidden" style={{ width: "100%", background: "#1A1512", color: "#D9CFC6", padding: "24px 20px", alignItems: "center", gap: 12 }}>
        <BrandMark size={36} />
        <div>
          <div style={{ color: "#FFFFFF", fontWeight: 700, fontFamily: "var(--font-display)", fontSize: 18 }}>NSO Tracker</div>
          <div style={{ color: "#9C8F84", fontSize: 11, letterSpacing: ".08em", textTransform: "uppercase" }}>Third Wave Coffee · internal</div>
        </div>
      </div>

      <main style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", padding: "16px 24px 40px" }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <ThemeToggle />
        </div>

        <div style={{ margin: "auto", width: "100%", maxWidth: 400, paddingTop: 24 }}>
          {step === "details" ? (
            <>
              <h1 className="t-h1" style={{ marginBottom: 6 }}>
                Sign in
              </h1>
              <p className="t-body muted" style={{ margin: "0 0 24px" }}>
                Enter your Employee ID and work email. We&apos;ll email you a 6-digit code. No password needed.
              </p>

              <form onSubmit={sendCode} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {error && <Banner tone="late">{error}</Banner>}

                <Field label="Employee ID" htmlFor="login-employee-id">
                  <Input
                    id="login-employee-id"
                    type="text"
                    icon={IdCard}
                    mono
                    style={{ textTransform: "uppercase" }}
                    placeholder="EMP001"
                    autoComplete="username"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    required
                    autoFocus
                  />
                </Field>

                <Field label="Work email" htmlFor="login-email">
                  <Input
                    id="login-email"
                    type="email"
                    icon={Mail}
                    placeholder="you@thirdwavecoffee.in"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </Field>

                <Button
                  id="login-submit"
                  type="submit"
                  variant="primary"
                  size="lg"
                  block
                  loading={loading}
                  disabled={!employeeId.trim() || !email.trim()}
                >
                  {loading ? "Sending code…" : "Email me a code"}
                  {!loading && <ArrowRight aria-hidden="true" />}
                </Button>
              </form>
            </>
          ) : (
            <>
              <h1 className="t-h1" style={{ marginBottom: 6 }}>
                Check your email
              </h1>
              <p className="t-body muted" style={{ margin: "0 0 24px" }}>
                If <span className="mono">{email.trim()}</span> matches an active account, a 6-digit code is on its way. It works once and
                expires in 10 minutes.
              </p>

              <form onSubmit={handleVerify} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {error && <Banner tone="late">{error}</Banner>}

                <Field label="6-digit code" htmlFor="login-code">
                  <Input
                    id="login-code"
                    type="text"
                    icon={KeyRound}
                    mono
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={9}
                    placeholder="123456"
                    style={{ letterSpacing: "0.3em", fontSize: 18 }}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    autoFocus
                  />
                </Field>

                <Button
                  id="login-verify"
                  type="submit"
                  variant="primary"
                  size="lg"
                  block
                  loading={loading}
                  disabled={code.replace(/\D/g, "").length !== 6}
                >
                  {loading ? "Signing in…" : "Sign in"}
                  {!loading && <ArrowRight aria-hidden="true" />}
                </Button>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <Button type="button" variant="ghost" size="sm" icon={ArrowLeft} onClick={backToDetails} disabled={loading}>
                    Change details
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => sendCode()} disabled={loading || cooldown > 0}>
                    {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
                  </Button>
                </div>
              </form>
            </>
          )}

          <div style={{ borderTop: "1px solid var(--line)", margin: "28px 0 16px" }} />
          <p className="t-sm muted" style={{ margin: 0 }}>
            No email arrived? Check spam, or ask your admin to confirm your Employee ID and email.
          </p>
        </div>
      </main>
    </div>
  );
}
