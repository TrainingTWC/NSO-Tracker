import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatDepartment, daysDiff } from "../lib/utils";
import type { Id } from "../../convex/_generated/dataModel";
import {
  CheckCircle2,
  AlertTriangle,
  Pencil,
  Loader2,
  X,
} from "lucide-react";

interface Props {
  storeId: Id<"stores">;
  storeTasks: any[];
  storeStatus: string;
}

export default function TaskWorkstream({ storeId: _storeId, storeTasks, storeStatus }: Props) {
  const { token, canAccessDepartment } = useAuth();
  const [editingTask, setEditingTask] = useState<any>(null);

  const toggleComplete = useMutation(api.tasks.toggleTaskComplete);

  // Group by department
  const deptGroups: Record<string, any[]> = {};
  for (const t of storeTasks) {
    if (!deptGroups[t.department]) deptGroups[t.department] = [];
    deptGroups[t.department].push(t);
  }

  const deptOrder = [
    "Legal",
    "Finance",
    "Projects",
    "SupplyChain",
    "HR",
    "Training",
    "NSO_Ops",
  ];

  const isLocked = storeStatus === "OPENED" || storeStatus === "DROPPED";

  const handleToggle = async (taskId: Id<"tasks">) => {
    if (!token || isLocked) return;
    try {
      await toggleComplete({ token, taskId });
    } catch (err: any) {
      alert(err?.data || err?.message || "Failed.");
    }
  };

  return (
    <div className="space-y-4">
      {deptOrder.map((dept) => {
        const tasks = deptGroups[dept];
        if (!tasks || tasks.length === 0) return null;

        const canEdit = canAccessDepartment(dept) && !isLocked;

        return (
          <div key={dept} className="glass-card-static overflow-hidden">
            {/* Department Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/5">
              <h3 className="text-sm font-semibold text-white">
                {formatDepartment(dept)}
              </h3>
              {canEdit && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  You can edit
                </span>
              )}
            </div>

            {/* Task Rows */}
            <div>
              {tasks.map((task: any) => {
                const deadlineVariance = daysDiff(
                  task.currentClosureDate,
                  task.statutoryDeadline
                );
                const isSnagged = deadlineVariance > 0;

                return (
                  <div
                    key={task._id}
                    className="flex items-center gap-4 px-5 py-3 border-b border-white/3 last:border-b-0 hover:bg-white/2 transition-colors"
                  >
                    {/* Completion Toggle */}
                    <button
                      onClick={() => canEdit && handleToggle(task._id)}
                      className={`shrink-0 ${
                        canEdit ? "cursor-pointer" : "cursor-default"
                      }`}
                      disabled={!canEdit}
                    >
                      {task.isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      ) : isSnagged ? (
                        <AlertTriangle className="w-5 h-5 text-red-400" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-gray-700" />
                      )}
                    </button>

                    {/* Task Info */}
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          task.isCompleted
                            ? "text-gray-500 line-through"
                            : "text-gray-200"
                        }`}
                      >
                        {task.taskName}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-[10px] text-gray-600">
                          Statutory:{" "}
                          <span style={{ fontFamily: "var(--font-mono)" }}>
                            {formatIST(task.statutoryDeadline)}
                          </span>
                        </span>
                        {isSnagged && (
                          <span className="text-[10px] text-red-400 font-medium">
                            +{deadlineVariance}d delay
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Current Closure Date */}
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-medium ${
                          isSnagged ? "text-red-400" : "text-gray-300"
                        }`}
                        style={{ fontFamily: "var(--font-mono)" }}
                      >
                        {formatIST(task.currentClosureDate)}
                      </p>
                      <p className="text-[10px] text-gray-600">closure</p>
                    </div>

                    {/* Edit Button */}
                    {canEdit && !task.isCompleted && (
                      <button
                        className="p-2 text-gray-600 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-all"
                        onClick={() => setEditingTask(task)}
                        title="Update Timeline"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {storeTasks.length === 0 && (
        <div className="glass-card-static py-16 text-center text-sm text-gray-600">
          No tasks yet. Sign the agreement to generate statutory timelines.
        </div>
      )}

      {/* Update Timeline Modal */}
      {editingTask && (
        <UpdateTimelineModal
          task={editingTask}
          onClose={() => setEditingTask(null)}
        />
      )}
    </div>
  );
}

// ─── Inline Timeline Update Modal ────────────────────────────────
function UpdateTimelineModal({
  task,
  onClose,
}: {
  task: any;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const updateTimeline = useMutation(api.tasks.updateTaskTimeline);

  const [newDate, setNewDate] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newDate || !reason) return;

    setLoading(true);
    setError("");
    try {
      const d = new Date(newDate);
      d.setUTCHours(0, 0, 0, 0);

      await updateTimeline({
        token,
        taskId: task._id,
        newDate: d.toISOString(),
        reason,
      });
      onClose();
    } catch (err: any) {
      setError(err?.data || err?.message || "Update failed.");
    } finally {
      setLoading(false);
    }
  };

  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const modal = (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        animation: "fade-in-up 0.2s ease",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(520px, 90vw)",
          maxHeight: "85vh",
          overflowY: "auto",
          background: "#111827",
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 20,
          padding: 32,
          boxShadow: "0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(99,102,241,0.1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2
              className="text-lg font-bold text-white"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Update Timeline
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {task.taskName} · {formatDepartment(task.department)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-600 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Current date info */}
        <div className="flex gap-4 mb-5 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <div>
            <p className="text-[10px] text-gray-500 uppercase">Statutory</p>
            <p className="text-sm text-gray-300" style={{ fontFamily: "var(--font-mono)" }}>
              {formatIST(task.statutoryDeadline)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-gray-500 uppercase">Current</p>
            <p className="text-sm text-white font-medium" style={{ fontFamily: "var(--font-mono)" }}>
              {formatIST(task.currentClosureDate)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="input-label">New Closure Date</label>
            <input
              type="date"
              className="input-field"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div>
            <label className="input-label">Reason for Change *</label>
            <textarea
              className="input-field"
              placeholder="Explain the delay or advancement reason..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button type="button" className="btn-ghost flex-1" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={loading || !newDate || !reason}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Update Timeline"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
