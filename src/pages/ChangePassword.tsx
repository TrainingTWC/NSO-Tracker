import { useState } from "react";
import { useAction } from "convex/react";
import { useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { AuthFrame } from "../components/AuthFrame";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { PasswordRules } from "../components/PasswordRules";

export default function ChangePassword() {
  const { token, user } = useAuth();
  const changePassword = useAction(api.passwordAuth.changePassword);
  const navigate = useNavigate();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const identifiers = [user?.email, user?.employeeId].filter(Boolean).map((v) => String(v).toLowerCase());
  const rules = [
    { label: "At least 10 characters", ok: next.length >= 10 },
    { label: "Both entries match", ok: next.length > 0 && next === confirm },
    { label: "Not your email or Employee ID", ok: next.length > 0 && !identifiers.includes(next.toLowerCase()) },
  ];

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
    <AuthFrame>
      <Card padded={false}>
        <div className="card-hd">
          <div>
            <h1 className="t-h1" style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <KeyRound aria-hidden="true" style={{ width: 22, height: 22, color: "var(--ink-2)" }} />
              Change password
            </h1>
            <p className="t-sm muted" style={{ margin: "6px 0 0" }}>Other devices will be signed out.</p>
          </div>
        </div>
        <form onSubmit={submit} className="card-bd" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {error && <Banner tone="late">{error}</Banner>}

          <Field label="Current password" htmlFor="cp-current">
            <Input
              id="cp-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <Field label="New password" htmlFor="cp-new" hint="At least 10 characters.">
            <Input
              id="cp-new"
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
            />
          </Field>
          <Field label="Confirm new password" htmlFor="cp-confirm">
            <Input
              id="cp-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
          </Field>

          <PasswordRules rules={rules} />

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Button type="submit" variant="primary" size="lg" block loading={loading} disabled={!current || !next || !confirm}>
              Save password
            </Button>
            <Button as="link" to="/dashboard" variant="ghost" block>
              Cancel
            </Button>
          </div>
        </form>
      </Card>
    </AuthFrame>
  );
}
