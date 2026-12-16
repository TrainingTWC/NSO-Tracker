import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, IdCard, Link2, Mail, Lock } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { Button } from "../components/ui/Button";
import { Field } from "../components/ui/Field";
import { Input } from "../components/ui/Input";
import { IconButton } from "../components/ui/IconButton";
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

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [employeeId, setEmployeeId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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

  const ready = Boolean(employeeId && email && password);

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
        <p style={{ color: "#9C8F84", fontSize: 13, margin: 0 }}>Access is by invitation from a Super Admin.</p>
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
          <h1 className="t-h1" style={{ marginBottom: 6 }}>
            Sign in
          </h1>
          <p className="t-body muted" style={{ margin: "0 0 24px" }}>
            Use the Employee ID and work email your admin registered.
          </p>

          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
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

            <div className="field">
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                <label htmlFor="login-password" className="label">
                  Password
                </label>
                <span className="hint">Forgot it? Ask your admin to reset.</span>
              </div>
              <div style={{ position: "relative" }}>
                <div className="input-wrap">
                  <Lock aria-hidden="true" />
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{ paddingRight: 48 }}
                  />
                </div>
                <div style={{ position: "absolute", right: 6, top: 4 }}>
                  <IconButton
                    icon={showPassword ? EyeOff : Eye}
                    label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    style={{ width: 36, height: 36 }}
                  />
                </div>
              </div>
            </div>

            <Button
              id="login-submit"
              type="submit"
              variant="primary"
              size="lg"
              block
              loading={loading}
              disabled={!ready}
            >
              {loading ? "Signing in…" : "Sign in"}
              {!loading && <ArrowRight aria-hidden="true" />}
            </Button>
          </form>

          <div style={{ borderTop: "1px solid var(--line)", margin: "28px 0 16px" }} />
          <p className="t-sm muted" style={{ display: "flex", gap: 10, alignItems: "flex-start", margin: 0 }}>
            <Link2 aria-hidden="true" style={{ width: 16, height: 16, flex: "none", marginTop: 2 }} />
            First time here? Open the personal invite link your admin sent you to set a password.
          </p>
        </div>
      </main>
    </div>
  );
}
