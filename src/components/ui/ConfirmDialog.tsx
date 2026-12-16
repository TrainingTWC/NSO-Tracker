import { useId, useState, type ReactNode } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Field } from "./Field";
import { Input } from "./Input";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  tone?: "danger";
  /** When set, the confirm button stays disabled until this exact text is typed. */
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

export function ConfirmDialog({ open, title, body, confirmLabel, tone, requireText, onConfirm, onCancel, busy = false }: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const matches = !requireText || typed === requireText;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm} loading={busy} disabled={!matches}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="t-body soft">{body}</div>
      {requireText && (
        <Field label={`Type ${requireText} to confirm`} htmlFor={inputId} required>
          <Input
            id={inputId}
            mono
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
      )}
    </Modal>
  );
}
