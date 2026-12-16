import { useState } from "react";
import { useMutation } from "convex/react";
import { CheckCircle2, Lock, Pencil } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { DEPT_ORDER, daysDiff, formatDepartment, formatIST } from "../lib/utils";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
import { Modal } from "./ui/Modal";
import { Field } from "./ui/Field";
import { Input, Textarea } from "./ui/Input";
import { Banner } from "./ui/Banner";
import { DelayTag } from "./ui/Tag";
import { useToast } from "./ui/useToast";

type TaskDoc = Doc<"tasks">;

interface Props {
  storeId: Id<"stores">;
  storeTasks: TaskDoc[];
  storeStatus: string;
  targetDoo: string;
  projectedDoo: string;
}

export default function TaskWorkstream({ storeTasks, storeStatus, targetDoo, projectedDoo }: Props) {
  const { token, canAccessDepartment } = useAuth();
  const toast = useToast();
  const [editingTask, setEditingTask] = useState<TaskDoc | null>(null);
  const toggleComplete = useMutation(api.tasks.toggleTaskComplete);

  const deptGroups: Record<string, TaskDoc[]> = {};
  for (const t of storeTasks) {
    if (!deptGroups[t.department]) deptGroups[t.department] = [];
    deptGroups[t.department].push(t);
  }

  const isLocked = storeStatus === "OPENED" || storeStatus === "DROPPED";

  const handleToggle = async (taskId: Id<"tasks">) => {
    if (!token || isLocked) return;
    try {
      await toggleComplete({ token, taskId });
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      toast({ tone: "error", text: String(e?.data || e?.message || "That change didn't save.") });
    }
  };

  if (storeTasks.length === 0) {
    return (
      <Card>
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <p className="t-h2" style={{ margin: 0 }}>No tasks yet</p>
          <p className="t-sm muted" style={{ margin: "6px 0 0" }}>
            Sign the agreement to generate statutory timelines.
          </p>
        </div>
      </Card>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {DEPT_ORDER.map((dept) => {
        const tasks = deptGroups[dept];
        if (!tasks || tasks.length === 0) return null;
        const canEdit = canAccessDepartment(dept) && !isLocked;
        const done = tasks.filter((t) => t.isCompleted).length;

        return (
          <Card
            key={dept}
            padded={false}
            title={`${formatDepartment(dept)} · ${done}/${tasks.length}`}
            actions={<span className="pill">{canEdit ? "You can edit" : "View only"}</span>}
          >
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {tasks.map((task) => {
                const delay = daysDiff(task.currentClosureDate, task.statutoryDeadline);
                const late = delay > 0;
                const movesOpening = Boolean(targetDoo) && new Date(task.currentClosureDate) > new Date(targetDoo);
                const ownDept = canAccessDepartment(dept);
                return (
                  <li
                    key={task._id}
                    style={{
                      borderTop: "1px solid var(--line)",
                      padding: "12px 20px",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 14,
                      minHeight: 64,
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={task.isCompleted}
                      aria-label={`${task.isCompleted ? "Mark not done" : "Mark done"}: ${task.taskName}`}
                      disabled={!canEdit}
                      onClick={() => handleToggle(task._id)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        flex: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: canEdit ? "pointer" : "not-allowed",
                        background: task.isCompleted ? "var(--ok)" : "var(--surface)",
                        border: task.isCompleted ? "2px solid var(--ok)" : `2px solid ${late ? "var(--late)" : "var(--line-2)"}`,
                        color: "#FFFFFF",
                        padding: 0,
                      }}
                    >
                      {task.isCompleted && <CheckCircle2 aria-hidden="true" style={{ width: 18, height: 18 }} />}
                    </button>

                    <div style={{ flex: "1 1 220px", minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          color: task.isCompleted ? "var(--ink-3)" : "var(--ink)",
                          textDecoration: task.isCompleted ? "line-through" : "none",
                        }}
                      >
                        {task.taskName}
                      </div>
                      <div className="t-xs muted">
                        Standard deadline {formatIST(task.statutoryDeadline)}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <DelayTag days={delay} movesOpening={movesOpening} />
                      <div style={{ textAlign: "right", minWidth: 96 }}>
                        <div
                          className="mono"
                          style={{ fontWeight: 600, color: late ? "var(--late)" : "var(--ink)" }}
                        >
                          {formatIST(task.currentClosureDate, "dd MMM yyyy")}
                        </div>
                        <div className="t-xs muted">closure</div>
                      </div>
                      {canEdit && !task.isCompleted ? (
                        <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditingTask(task)}>
                          Change date
                        </Button>
                      ) : (
                        <span className="t-xs muted" style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 96, justifyContent: "flex-end" }}>
                          <Lock aria-hidden="true" style={{ width: 12, height: 12 }} />
                          {!ownDept ? `${formatDepartment(dept)} only` : "Locked"}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}

      {editingTask && (
        <ChangeDateDialog
          task={editingTask}
          allTasks={storeTasks}
          projectedDoo={projectedDoo}
          onClose={() => setEditingTask(null)}
        />
      )}
    </div>
  );
}

function maxIso(values: string[]): string | null {
  let best: number | null = null;
  for (const v of values) {
    const t = new Date(v).getTime();
    if (!Number.isNaN(t) && (best === null || t > best)) best = t;
  }
  return best === null ? null : new Date(best).toISOString();
}

function ChangeDateDialog({
  task,
  allTasks,
  projectedDoo,
  onClose,
}: {
  task: TaskDoc;
  allTasks: TaskDoc[];
  projectedDoo: string;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const updateTimeline = useMutation(api.tasks.updateTaskTimeline);
  const [newDate, setNewDate] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Preview: the projected opening is the latest closure date across the store's tasks.
  let preview: string | null = null;
  if (newDate) {
    const others = allTasks.filter((t) => t._id !== task._id).map((t) => t.currentClosureDate);
    const newest = maxIso([...others, `${newDate}T00:00:00.000Z`]);
    if (newest && projectedDoo && new Date(newest) > new Date(projectedDoo)) {
      preview = newest;
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDate || !reason) return;
    setLoading(true);
    setError("");
    try {
      const d = new Date(newDate);
      d.setUTCHours(0, 0, 0, 0);
      await updateTimeline({ token, taskId: task._id, newDate: d.toISOString(), reason });
      onClose();
    } catch (err: unknown) {
      const e2 = err as { data?: unknown; message?: string };
      setError(String(e2?.data || e2?.message || "Update failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Change closure date"
      description={`${task.taskName} · ${formatDepartment(task.department)}`}
      busy={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" form="change-date-form" loading={loading} disabled={!newDate || !reason}>
            Save and log change
          </Button>
        </>
      }
    >
      {error && <Banner tone="late">{error}</Banner>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 12, border: "1px solid var(--line)", borderRadius: 10, padding: 14, background: "var(--surface-2)" }}>
        <div>
          <div className="t-over">Standard deadline</div>
          <div className="mono" style={{ marginTop: 4 }}>{formatIST(task.statutoryDeadline, "dd MMM yyyy")}</div>
        </div>
        <div>
          <div className="t-over">Current closure</div>
          <div className="mono" style={{ marginTop: 4, fontWeight: 600 }}>{formatIST(task.currentClosureDate, "dd MMM yyyy")}</div>
        </div>
      </div>
      <form id="change-date-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Field label="New closure date" htmlFor="change-date-input" required>
          <Input
            id="change-date-input"
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            required
            autoFocus
          />
        </Field>
        <Field label="Reason (saved to the snag log)" htmlFor="change-date-reason" required>
          <Textarea
            id="change-date-reason"
            placeholder="Explain the delay or advancement reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
          />
        </Field>
        {preview && (
          <Banner tone="warn">This moves the projected opening to {formatIST(preview, "dd MMM yyyy")}.</Banner>
        )}
      </form>
    </Modal>
  );
}
