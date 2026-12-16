import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Link2 } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { AuthFrame } from "../components/AuthFrame";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { PasswordRules } from "../components/PasswordRules";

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

  const identifiers = [email, employeeId].filter(Boolean).map((v) => v.trim().toLowerCase());
  const rules = [
    { label: "At least 10 characters", ok: password.length >= 10 },
    { label: "Both entries match", ok: password.length > 0 && password === confirm },
    { label: "Not your email or Employee ID", ok: password.length > 0 && !identifiers.includes(password.toLowerCase()) },
  ];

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

  if (!inviteToken) {
    return (
      <AuthFrame>
        <Card>
          <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "12px 8px" }}>
            <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, background: "var(--sunken)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <Link2 style={{ width: 22, height: 22, color: "var(--ink-2)" }} />
            </span>
            <h1 className="t-h2">This invite link no longer works</h1>
            <p className="t-sm muted" style={{ margin: 0 }}>
              Invite links work once and expire. Ask your administrator for a new one.
            </p>
            <Button as="link" to="/login" variant="secondary">
              Back to sign in
            </Button>
          </div>
        </Card>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <div style={{ textAlign: "center" }}>
        <h1 className="t-h1">Welcome to NSO Tracker</h1>
        <p className="t-body muted" style={{ margin: "6px 0 0" }}>
          Confirm your details and choose a password.
        </p>
      </div>

      <Card>
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {error && <Banner tone="late">{error}</Banner>}

          <Field label="Employee ID" htmlFor="activate-employee-id">
            <Input
              id="activate-employee-id"
              mono
              style={{ textTransform: "uppercase" }}
              autoComplete="username"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <Field label="Work email" htmlFor="activate-email">
            <Input
              id="activate-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Create password" htmlFor="activate-password" hint="At least 10 characters.">
            <Input
              id="activate-password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <Field label="Type it again" htmlFor="activate-confirm">
            <Input
              id="activate-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </Field>

          <PasswordRules rules={rules} />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            loading={loading}
            disabled={!employeeId || !email || !rules.every((r) => r.ok)}
          >
            Set password and sign in
          </Button>
        </form>
      </Card>

      <p className="t-xs muted" style={{ textAlign: "center", margin: 0 }}>
        This link is personal and works once. Don&apos;t forward it.
      </p>
    </AuthFrame>
  );
}
