import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatStatus, getStatusBadgeClass } from "../lib/utils";
import type { Id } from "../../convex/_generated/dataModel";
import {
  Plus,
  Search,
  Trash2,
  ExternalLink,
  ChevronRight,
  Lock,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

// ─── Column groups ────────────────────────────────────────────────
const LOCATION_FIELDS: [string, string][] = [
  ["city", "City"],
  ["state", "State"],
  ["region", "Region"],
  ["pincode", "Pincode"],
  ["address", "Address"],
];
const PROSPECTING_FIELDS: [string, string][] = [
  ["bdVisitDate", "BD Visit"],
  ["opsVisitDate", "Ops Visit"],
  ["docVerificationDate", "Doc Verification"],
  ["servicesAvailabilityDate", "Services Availability"],
];
const LAYOUT_FIELDS: [string, string][] = [
  ["layoutInitiateDate", "Layout Initiate"],
  ["layoutClosureDate", "Layout Closure"],
  ["bdNegotiationDate", "BD Negotiation"],
  ["lfrDocSubmittedDate", "LFR Doc Submitted"],
  ["draftLoiSharedDate", "Draft LOI Shared"],
];
const SAM_FIELDS: [string, string][] = [
  ["showcashPreSamDate", "Showcase P&L"],
  ["preSamDate", "Pre-SAM"],
  ["firstProposedSamDate", "1st Proposed"],
  ["samApprovalDate", "SAM Approval"],
];
const AGRPREP_FIELDS: [string, string][] = [
  ["loiDdrInitiateDate", "LOI/DDR Initiate"],
  ["sdrPlanDate", "SDR Plan"],
  ["sdrReceivedDate", "SDR Received"],
  ["depositInitiateDate", "Deposit Initiate"],
];
const AGREEMENT_FIELDS: [string, string][] = [
  ["agreementRevertLlDate", "Agr. Revert (LL)"],
  ["agreementClosureDate", "Agr. Closure"],
  ["ddrReportDate", "DDR Report"],
  ["agreementSigningLlDate", "Signing (LL)"],
  ["agreementSigningTwcDate", "Signing (TWC)"],
  ["actualAgreementSignedDate", "Actual Signed"],
];
const CONSTRUCTION_FIELDS: [string, string][] = [
  ["constructionPlanDate", "Constr. Plan"],
  ["constructionStartDate", "Constr. Start"],
  ["handoverDate", "Handover"],
];
const NOTES_TEXT_FIELDS: [string, string][] = [
  ["rentalNotes", "Rental Notes"],
  ["samAds", "SAM ADS"],
  ["remark", "Remark"],
];

// taskName must match convex/stores.ts's TASK_TEMPLATES exactly
const TASK_COLUMNS: { key: string; dept: string; taskName: string; label: string }[] = [
  { key: "agreementSigning", dept: "Legal", taskName: "Agreement Signing", label: "Agreement Signing" },
  { key: "operatingLicense", dept: "Legal", taskName: "Operating License", label: "Operating License" },
  { key: "commercialDisb", dept: "Finance", taskName: "Commercial Disbursements", label: "Commercial Disb." },
  { key: "civilWork", dept: "Projects", taskName: "Civil Work", label: "Civil Work" },
  { key: "elecPlumbing", dept: "Projects", taskName: "Electrical & Plumbing", label: "Elec. & Plumbing" },
  { key: "interiorFitouts", dept: "Projects", taskName: "Interior & Fitouts", label: "Interior & Fitouts" },
  { key: "equipmentSourcing", dept: "SupplyChain", taskName: "Equipment Sourcing", label: "Equipment Sourcing" },
  { key: "inventorySourcing", dept: "SupplyChain", taskName: "Inventory Sourcing", label: "Inventory Sourcing" },
  { key: "staffRecruitment", dept: "HR", taskName: "Staff Recruitment", label: "Staff Recruitment" },
  { key: "staffTraining", dept: "Training", taskName: "Staff Training", label: "Staff Training" },
  { key: "opsHandover", dept: "NSO_Ops", taskName: "Operations Handover", label: "Ops Handover" },
  { key: "operationalDryRun", dept: "NSO_Ops", taskName: "Operational Dry Run", label: "Operational Dry Run" },
];

const EMPTY_BD_PIPELINE: Record<string, string> = {
  bdVisitDate: "", opsVisitDate: "", docVerificationDate: "", servicesAvailabilityDate: "",
  layoutInitiateDate: "", layoutClosureDate: "", bdNegotiationDate: "", lfrDocSubmittedDate: "",
  draftLoiSharedDate: "", showcashPreSamDate: "", preSamDate: "", firstProposedSamDate: "",
  samApprovalDate: "", loiDdrInitiateDate: "", sdrPlanDate: "", sdrReceivedDate: "",
  depositInitiateDate: "", agreementRevertLlDate: "", agreementClosureDate: "", ddrReportDate: "",
  agreementSigningLlDate: "", agreementSigningTwcDate: "", actualAgreementSignedDate: "",
  agreementRegistration: "", constructionPlanDate: "", constructionStartDate: "", handoverDate: "",
};

type RowForm = {
  storeId: string; name: string; address: string; city: string; state: string; pincode: string;
  region: string; assetType: string; storeConcept: string; bdManager: string; relocationOrNew: string;
  carpetArea: string; covers: string; rentalNotes: string; samAds: string; remark: string; targetDoo: string;
  bdPipeline: Record<string, string>;
};

function toDateInput(iso?: string): string {
  return iso ? iso.slice(0, 10) : "";
}
function fromDateInput(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}
function seedFromStore(store: any): RowForm {
  const bp: Record<string, string> = { ...EMPTY_BD_PIPELINE };
  for (const [k, v] of Object.entries(store.bdPipeline || {})) {
    bp[k] = k === "agreementRegistration" ? ((v as string) || "") : toDateInput(v as string);
  }
  return {
    storeId: store.storeId,
    name: store.name,
    address: store.locationDetails.address,
    city: store.locationDetails.city,
    state: store.locationDetails.state,
    pincode: store.locationDetails.pincode,
    region: store.region || "",
    assetType: store.assetType || "",
    storeConcept: store.storeConcept || "",
    bdManager: store.bdManager || "",
    relocationOrNew: store.relocationOrNew || "",
    carpetArea: store.carpetArea != null ? String(store.carpetArea) : "",
    covers: store.covers != null ? String(store.covers) : "",
    rentalNotes: store.rentalNotes || "",
    samAds: store.samAds || "",
    remark: store.remark || "",
    targetDoo: toDateInput(store.targetDoo),
    bdPipeline: bp,
  };
}

const ASSET_TYPES = ["Airport", "Corporate", "Highway", "Hospital", "HS Cafe", "Mall", "Metro Station", "Shop in Shop", "University", "Kiosk"];
const STORE_CONCEPTS = ["Full Dine in", "Grab & GO", "ZIP Cafe", "Kiosk", "Mall"];

export default function BulkSiteEditor() {
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const stores = useQuery(api.stores.listStoresWithTasks, token ? { token } : "skip");
  const updateStore = useMutation(api.stores.updateStore);
  const deleteStore = useMutation(api.stores.deleteStore);
  const updateTaskTimeline = useMutation(api.tasks.updateTaskTimeline);
  const toggleTaskComplete = useMutation(api.tasks.toggleTaskComplete);

  const [forms, setForms] = useState<Record<string, RowForm>>({});
  const [seededStores, setSeededStores] = useState<typeof stores>(undefined);
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(["dept-legal", "dept-finance", "dept-projects", "dept-supply", "dept-hr", "dept-training", "dept-nsoops"]));
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; text: string }>({ kind: "idle", text: "" });
  const [popover, setPopover] = useState<{ storeDocId: string; taskId: string; label: string; dept: string } | null>(null);
  const [popDate, setPopDate] = useState("");
  const [popReason, setPopReason] = useState("");
  const [popLoading, setPopLoading] = useState(false);
  const [popError, setPopError] = useState("");

  const isAdmin = user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";
  const canEditSite = isAdmin || user?.department === "BD";

  // Seed local editable form state for any store not yet represented, adjusting
  // state during render (React's documented pattern for deriving state from a
  // changed query result) rather than in an effect — avoids an extra render
  // pass and stays correct under dev-mode double-invocation, since it's keyed
  // off `stores` identity rather than any externally mutated ref.
  if (stores && stores !== seededStores) {
    setSeededStores(stores);
    const next = { ...forms };
    let changed = false;
    for (const s of stores) {
      if (!(s._id in forms)) {
        next[s._id] = seedFromStore(s);
        changed = true;
      }
    }
    if (changed) setForms(next);
  }

  if (user === undefined || stores === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const filtered = stores.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      s.storeId.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.locationDetails.city.toLowerCase().includes(q)
    );
  });

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const updateField = (storeDocId: string, field: string, value: string) => {
    setForms((f) => ({ ...f, [storeDocId]: { ...f[storeDocId], [field]: value } }));
  };
  const updateBdField = (storeDocId: string, key: string, value: string) => {
    setForms((f) => ({
      ...f,
      [storeDocId]: { ...f[storeDocId], bdPipeline: { ...f[storeDocId].bdPipeline, [key]: value } },
    }));
  };

  const saveRow = async (storeDocId: string) => {
    if (!token || !canEditSite) return;
    const form = forms[storeDocId];
    if (!form) return;
    if (!form.storeId.trim() || !form.name.trim() || !form.city.trim() || !form.state.trim()) {
      setStatus({ kind: "error", text: "Store ID, name, and city/state are required." });
      return;
    }
    setStatus({ kind: "saving", text: "Saving…" });
    try {
      const bdPipelinePayload: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(form.bdPipeline)) {
        bdPipelinePayload[k] = k === "agreementRegistration" ? (v || undefined) : (v ? fromDateInput(v) : undefined);
      }
      await updateStore({
        token,
        storeId: storeDocId as Id<"stores">,
        newStoreId: form.storeId.toUpperCase().trim(),
        name: form.name.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        region: form.region || undefined,
        assetType: form.assetType || undefined,
        storeConcept: form.storeConcept || undefined,
        bdManager: form.bdManager.trim() || undefined,
        relocationOrNew: (form.relocationOrNew || undefined) as any,
        carpetArea: form.carpetArea ? Number(form.carpetArea) : undefined,
        covers: form.covers ? Number(form.covers) : undefined,
        rentalNotes: form.rentalNotes.trim() || undefined,
        samAds: form.samAds.trim() || undefined,
        remark: form.remark.trim() || undefined,
        targetDoo: form.targetDoo ? fromDateInput(form.targetDoo) : "",
        bdPipeline: bdPipelinePayload as any,
      });
      setStatus({ kind: "saved", text: "All changes saved." });
    } catch (err: any) {
      setStatus({ kind: "error", text: err?.data || err?.message || "Failed to save." });
    }
  };

  const canEditTask = (store: any, dept: string) => {
    if (store.status === "OPENED" || store.status === "DROPPED") return false;
    return isAdmin || user?.department === dept;
  };

  const openPopover = (storeDocId: string, task: any, col: { dept: string; label: string }) => {
    if (!canEditTask(stores.find((s) => s._id === storeDocId), col.dept)) return;
    setPopError("");
    setPopDate(toDateInput(task.currentClosureDate));
    setPopReason("");
    setPopover({ storeDocId, taskId: task._id, label: col.label, dept: col.dept });
  };

  const saveTaskDate = async () => {
    if (!token || !popover) return;
    if (!popDate || !popReason.trim()) {
      setPopError("New date and a reason are both required.");
      return;
    }
    setPopLoading(true);
    setPopError("");
    try {
      await updateTaskTimeline({
        token,
        taskId: popover.taskId as Id<"tasks">,
        newDate: fromDateInput(popDate),
        reason: popReason.trim(),
      });
      setPopover(null);
    } catch (err: any) {
      setPopError(err?.data || err?.message || "Failed to update.");
    } finally {
      setPopLoading(false);
    }
  };

  const toggleComplete = async (store: any, task: any) => {
    if (!token || !canEditTask(store, task.department)) return;
    try {
      await toggleTaskComplete({ token, taskId: task._id });
    } catch (err: any) {
      setStatus({ kind: "error", text: err?.data || err?.message || "Failed to toggle." });
    }
  };

  const handleDelete = async (store: any) => {
    if (!token) return;
    if (!window.confirm(`Permanently delete "${store.name}" (${store.storeId})? This removes all its tasks, snag history, and the NSO docket. This cannot be undone.`)) return;
    try {
      await deleteStore({ token, storeId: store._id });
    } catch (err: any) {
      setStatus({ kind: "error", text: err?.data || err?.message || "Failed to delete." });
    }
  };

  const groupOpen = (g: string) => openGroups.has(g);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
            Sites — Bulk Editor
          </h1>
          <p className="text-sm text-gray-500">
            Edit every site inline, spreadsheet-style. Changes save when you leave a cell.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-600" />
            <input
              className="input-field py-2 pl-8 pr-3 text-xs w-56"
              placeholder="Search by ID, name, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canEditSite && (
            <button className="btn-primary py-2 px-4 text-xs flex items-center gap-2" onClick={() => navigate("/dashboard/stores/new")}>
              <Plus className="w-3.5 h-3.5" /> New Site
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 text-[11px] text-gray-500 mb-3 flex-wrap">
        <span><b className="text-white font-mono">{filtered.length}</b> of {stores.length} sites</span>
        <span>Frozen columns: Store ID · Name · Status</span>
        {status.kind !== "idle" && (
          <span
            className={`flex items-center gap-1.5 font-semibold ${
              status.kind === "error" ? "text-red-400" : status.kind === "saving" ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {status.kind === "saving" && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />}
            {status.kind === "saved" && <CheckCircle2 className="w-3 h-3" />}
            {status.kind === "error" && <AlertTriangle className="w-3 h-3" />}
            {status.text}
          </span>
        )}
        {!isAdmin && user?.department && (
          <span>
            Editing as <b className="text-indigo-400">{user.department}</b> — only your department's task dates are editable
            {canEditSite ? "" : "; site fields are read-only"}.
          </span>
        )}
      </div>

      {/* Grid */}
      <div className="bulk-grid-scroll glass-card-static">
        <table className="bulk-grid">
          <thead>
            <tr className="bg-grouprow">
              <th className="bg-frozen bg-col-id" rowSpan={2}>Identity</th>
              <th className="bg-frozen bg-col-name" rowSpan={2}></th>
              <th className="bg-frozen bg-col-status" rowSpan={2}>Status</th>
              <th colSpan={LOCATION_FIELDS.length}>Location</th>
              <th colSpan={6}>Classification</th>
              <GroupHeader name="prospecting" label={`Prospecting (${PROSPECTING_FIELDS.length})`} open={groupOpen("prospecting")} onToggle={toggleGroup} colSpan={PROSPECTING_FIELDS.length} />
              <GroupHeader name="layout" label={`Layout & Negotiation (${LAYOUT_FIELDS.length})`} open={groupOpen("layout")} onToggle={toggleGroup} colSpan={LAYOUT_FIELDS.length} />
              <GroupHeader name="sam" label={`SAM (${SAM_FIELDS.length})`} open={groupOpen("sam")} onToggle={toggleGroup} colSpan={SAM_FIELDS.length} />
              <GroupHeader name="agrprep" label={`Agreement Prep (${AGRPREP_FIELDS.length})`} open={groupOpen("agrprep")} onToggle={toggleGroup} colSpan={AGRPREP_FIELDS.length} />
              <GroupHeader name="agreement" label={`Agreement & Registration (${AGREEMENT_FIELDS.length + 1})`} open={groupOpen("agreement")} onToggle={toggleGroup} colSpan={AGREEMENT_FIELDS.length + 1} />
              <th colSpan={CONSTRUCTION_FIELDS.length + 2}>Construction &amp; Handover</th>
              <GroupHeader name="notes" label={`Commercial & Notes (${NOTES_TEXT_FIELDS.length})`} open={groupOpen("notes")} onToggle={toggleGroup} colSpan={NOTES_TEXT_FIELDS.length} />
              <th colSpan={2}>Legal Tasks</th>
              <th colSpan={1}>Finance Tasks</th>
              <th colSpan={3}>Projects Tasks</th>
              <th colSpan={2}>Supply Chain Tasks</th>
              <th colSpan={1}>HR Tasks</th>
              <th colSpan={1}>Training Tasks</th>
              <th colSpan={2}>NSO Ops Tasks</th>
              <th className="bg-frozen-right" rowSpan={2}></th>
            </tr>
            <tr className="bg-fieldrow">
              {LOCATION_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              <th>Asset Type</th><th>Concept</th><th>BD Manager</th><th>Reloc/New</th><th>Carpet Area</th><th>Covers</th>
              {groupOpen("prospecting") && PROSPECTING_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              {groupOpen("layout") && LAYOUT_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              {groupOpen("sam") && SAM_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              {groupOpen("agrprep") && AGRPREP_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              {groupOpen("agreement") && (
                <>
                  {AGREEMENT_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
                  <th>Registration</th>
                </>
              )}
              {CONSTRUCTION_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              <th>Target DOO</th><th>Projected</th>
              {groupOpen("notes") && NOTES_TEXT_FIELDS.map(([k, l]) => <th key={k}>{l}</th>)}
              {TASK_COLUMNS.map((c) => <th key={c.key}>{c.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {filtered.map((store) => {
              const form = forms[store._id];
              if (!form) return null;
              const disabled = !canEditSite;
              return (
                <BulkRow
                  key={store._id}
                  store={store}
                  form={form}
                  disabled={disabled}
                  openGroups={openGroups}
                  updateField={updateField}
                  updateBdField={updateBdField}
                  saveRow={saveRow}
                  canEditTask={canEditTask}
                  openPopover={openPopover}
                  toggleComplete={toggleComplete}
                  onDelete={() => handleDelete(store)}
                  onOpenEditor={() => navigate(`/dashboard/stores/${store._id}/edit`)}
                  isAdmin={isAdmin}
                />
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <div className="glass-card-static py-16 text-center text-sm text-gray-600 mt-4">
          No sites match your search.
        </div>
      )}

      {/* Reason popover (modal-lite) */}
      {popover && (
        <div className="modal-overlay" onClick={() => !popLoading && setPopover(null)}>
          <div className="modal-content" style={{ width: "min(360px, 90vw)", padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-bold text-white mb-1">{popover.label}</h3>
            <p className="text-[11px] text-gray-500 mb-4">
              Editing a {popover.dept.replace("_", " ")} task date is logged to this site's audit ledger — a reason is required.
            </p>
            <label className="input-label">New closure date</label>
            <input type="date" className="input-field mb-3" value={popDate} onChange={(e) => setPopDate(e.target.value)} />
            <label className="input-label">Reason for change</label>
            <textarea
              className="input-field mb-3"
              rows={3}
              placeholder="e.g. Vendor delay on final inspection..."
              value={popReason}
              onChange={(e) => setPopReason(e.target.value)}
            />
            {popError && <p className="text-xs text-red-400 mb-3">{popError}</p>}
            <div className="flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => setPopover(null)} disabled={popLoading}>
                Cancel
              </button>
              <button className="btn-primary flex-1" onClick={saveTaskDate} disabled={popLoading}>
                {popLoading ? "Saving…" : "Save & log change"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Group header cell ──────────────────────────────────────────
function GroupHeader({
  name, label, open, onToggle, colSpan,
}: { name: string; label: string; open: boolean; onToggle: (n: string) => void; colSpan: number }) {
  return (
    <th colSpan={open ? colSpan : 1} className="bg-group-toggle" onClick={() => onToggle(name)}>
      <span className="flex items-center gap-1 cursor-pointer select-none">
        <ChevronRight className={`w-3 h-3 transition-transform ${open ? "rotate-90" : ""}`} />
        {label}
      </span>
    </th>
  );
}

// ─── Row ─────────────────────────────────────────────────────────
function BulkRow({
  store, form, disabled, openGroups, updateField, updateBdField, saveRow,
  canEditTask, openPopover, toggleComplete, onDelete, onOpenEditor, isAdmin,
}: {
  store: any;
  form: RowForm;
  disabled: boolean;
  openGroups: Set<string>;
  updateField: (id: string, field: string, value: string) => void;
  updateBdField: (id: string, key: string, value: string) => void;
  saveRow: (id: string) => void;
  canEditTask: (store: any, dept: string) => boolean;
  openPopover: (id: string, task: any, col: { dept: string; label: string }) => void;
  toggleComplete: (store: any, task: any) => void;
  onDelete: () => void;
  onOpenEditor: () => void;
  isAdmin: boolean;
}) {
  const id = store._id;
  const cell = (field: string, mono = false, width = "w-24") => (
    <input
      className={`bulk-cell ${mono ? "font-mono" : ""} ${width}`}
      value={(form as any)[field] || ""}
      disabled={disabled}
      onChange={(e) => updateField(id, field, e.target.value)}
      onBlur={() => saveRow(id)}
    />
  );
  const dateCell = (field: string) => (
    <input
      type="date"
      className="bulk-cell font-mono"
      value={form.bdPipeline[field] || ""}
      disabled={disabled}
      onChange={(e) => updateBdField(id, field, e.target.value)}
      onBlur={() => saveRow(id)}
    />
  );

  return (
    <tr>
      <td className="bg-frozen bg-col-id">{cell("storeId", true, "w-28 uppercase font-bold")}</td>
      <td className="bg-frozen bg-col-name">{cell("name", false, "w-44 font-semibold")}</td>
      <td className="bg-frozen bg-col-status">
        <span className={`${getStatusBadgeClass(store.status)} cursor-pointer`} onClick={onOpenEditor} title="Manage stage in full editor">
          {formatStatus(store.status)}
        </span>
      </td>
      {LOCATION_FIELDS.map(([k]) => <td key={k}>{cell(k, k === "pincode")}</td>)}
      <td>
        <select className="bulk-cell w-28" value={form.assetType} disabled={disabled} onChange={(e) => updateField(id, "assetType", e.target.value)} onBlur={() => saveRow(id)}>
          <option value="">—</option>
          {ASSET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </td>
      <td>
        <select className="bulk-cell w-28" value={form.storeConcept} disabled={disabled} onChange={(e) => updateField(id, "storeConcept", e.target.value)} onBlur={() => saveRow(id)}>
          <option value="">—</option>
          {STORE_CONCEPTS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </td>
      <td>{cell("bdManager", false, "w-28")}</td>
      <td>
        <select className="bulk-cell w-24" value={form.relocationOrNew} disabled={disabled} onChange={(e) => updateField(id, "relocationOrNew", e.target.value)} onBlur={() => saveRow(id)}>
          <option value="">—</option>
          <option value="New">New</option>
          <option value="Relocation">Relocation</option>
        </select>
      </td>
      <td>{cell("carpetArea", true, "w-20")}</td>
      <td>{cell("covers", true, "w-16")}</td>

      {openGroups.has("prospecting") && PROSPECTING_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("layout") && LAYOUT_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("sam") && SAM_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("agrprep") && AGRPREP_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("agreement") && (
        <>
          {AGREEMENT_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
          <td>
            <select className="bulk-cell w-24" value={form.bdPipeline.agreementRegistration} disabled={disabled} onChange={(e) => updateBdField(id, "agreementRegistration", e.target.value)} onBlur={() => saveRow(id)}>
              <option value="">—</option>
              <option value="Yes">Yes</option>
              <option value="No">No</option>
              <option value="Notarized">Notarized</option>
            </select>
          </td>
        </>
      )}
      {CONSTRUCTION_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      <td>
        <input type="date" className="bulk-cell font-mono" value={form.targetDoo} disabled={disabled} onChange={(e) => updateField(id, "targetDoo", e.target.value)} onBlur={() => saveRow(id)} />
      </td>
      <td><span className="bulk-cell-readonly font-mono">{toDateInput(store.actualProjectedDoo) || "—"}</span></td>
      {openGroups.has("notes") && NOTES_TEXT_FIELDS.map(([k]) => <td key={k}>{cell(k, false, "w-32")}</td>)}

      {TASK_COLUMNS.map((col) => {
        const task = store.tasks.find((t: any) => t.department === col.dept && t.taskName === col.taskName);
        if (!task) return <td key={col.key}><span className="bulk-cell-readonly text-gray-700">—</span></td>;
        const editable = canEditTask(store, col.dept);
        const snagged = new Date(task.currentClosureDate) > new Date(task.statutoryDeadline);
        return (
          <td key={col.key}>
            <div className={`task-cell-inner ${editable ? "cursor-pointer" : "locked"}`}>
              <button
                className="task-toggle"
                disabled={!editable}
                onClick={() => toggleComplete(store, task)}
                title={task.isCompleted ? "Mark incomplete" : "Mark complete"}
              >
                {task.isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : snagged ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                ) : editable ? (
                  <span className="w-3 h-3 rounded-full border-2 border-gray-600" />
                ) : (
                  <Lock className="w-3 h-3 text-gray-600" />
                )}
              </button>
              <span
                className={`font-mono text-[11px] ${task.isCompleted ? "text-gray-500 line-through" : snagged ? "text-red-400" : "text-gray-300"}`}
                onClick={() => editable && openPopover(id, task, col)}
              >
                {toDateInput(task.currentClosureDate)}
              </span>
            </div>
          </td>
        );
      })}

      <td className="bg-frozen-right">
        <div className="flex items-center gap-1 justify-center">
          <button className="row-icon-btn" title="Open full editor" onClick={onOpenEditor}>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          {isAdmin && (
            <button className="row-icon-btn danger" title="Delete site" onClick={onDelete}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
