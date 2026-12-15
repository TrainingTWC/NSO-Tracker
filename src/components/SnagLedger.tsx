import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatDepartment, daysDiff } from "../lib/utils";
import type { Id } from "../../convex/_generated/dataModel";
import {
  ArrowRight,
  User,
} from "lucide-react";

interface Props {
  storeId: Id<"stores">;
}

export default function SnagLedger({ storeId }: Props) {
  const { token } = useAuth();
  const history = useQuery(api.tasks.getStoreHistory, token ? { token, storeId } : "skip");

  if (history === undefined) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="glass-card-static py-16 text-center text-sm text-gray-600">
        No timeline changes recorded yet. The audit log will appear here when
        departments update their closure dates.
      </div>
    );
  }

  return (
    <div className="glass-card-static overflow-hidden">
      <div className="px-6 py-4 border-b border-white/5">
        <h3
          className="text-sm font-semibold text-white"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Timeline Change Audit Log
        </h3>
        <p className="text-xs text-gray-600 mt-0.5">
          {history.length} change{history.length !== 1 ? "s" : ""} recorded
        </p>
      </div>

      <div className="timeline-track p-6">
        {history.map((entry) => {
          const delayDays = daysDiff(entry.newDate, entry.oldDate);
          const isDelay = delayDays > 0;
          const isAdvancement = delayDays < 0;

          return (
            <div
              key={entry._id}
              className={`timeline-node ${
                isDelay ? "snagged" : "completed"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="flex-1">
                  {/* Task & Department */}
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-white">
                      {entry.taskName}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-gray-500 border border-white/5">
                      {formatDepartment(entry.taskDepartment)}
                    </span>
                  </div>

                  {/* Date Change */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="text-xs text-gray-500"
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {formatIST(entry.oldDate)}
                    </span>
                    <ArrowRight className="w-3 h-3 text-gray-700" />
                    <span
                      className={`text-xs font-medium ${
                        isDelay
                          ? "text-red-400"
                          : isAdvancement
                          ? "text-emerald-400"
                          : "text-gray-400"
                      }`}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {formatIST(entry.newDate)}
                    </span>
                    {delayDays !== 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isDelay
                            ? "bg-red-500/10 text-red-400"
                            : "bg-emerald-500/10 text-emerald-400"
                        }`}
                      >
                        {isDelay ? "+" : ""}
                        {delayDays}d
                      </span>
                    )}
                  </div>

                  {/* Reason */}
                  <p className="text-xs text-gray-500 italic leading-relaxed">
                    "{entry.reason}"
                  </p>
                </div>

                {/* Meta */}
                <div className="text-right shrink-0">
                  <div className="flex items-center gap-1.5 text-xs text-gray-600 justify-end">
                    <User className="w-3 h-3" />
                    {entry.updatedByName}
                  </div>
                  <p
                    className="text-[10px] text-gray-700 mt-0.5"
                    style={{ fontFamily: "var(--font-mono)" }}
                  >
                    {formatIST(
                      new Date(entry.createdAt).toISOString(),
                      "dd MMM yyyy HH:mm"
                    )}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
