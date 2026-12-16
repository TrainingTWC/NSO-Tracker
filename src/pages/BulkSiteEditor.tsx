import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { AlertTriangle, CheckCircle2, ChevronRight, ExternalLink, Lock, Plus, Trash2 } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { formatStatus } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input, Textarea } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { FilterChip } from "../components/ui/FilterChip";
import { Modal } from "../components/ui/Modal";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { StatusChip } from "../components/ui/StatusChip";
import { Tag } from "../components/ui/Tag";
import { useToast } from "../components/ui/useToast";
import { EmptyState } from "../components/ui/EmptyState";
import { Search } from "lucide-react";

type StoreRow = FunctionReturnType<typeof api.stores.listStoresWithTasks>[number];
type TaskRow = StoreRow["tasks"][number];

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

type TextField = Exclude<keyof RowForm, "bdPipeline">;

function toDateInput(iso?: string): string {
  return iso ? iso.slice(0, 10) : "";
}
function fromDateInput(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}
function errorText(err: unknown, fallback: string): string {
  const e = err as { data?: unknown; message?: string };
  return String(e?.data || e?.message || fallback);
}

function seedFromStore(store: StoreRow): RowForm {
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
const GROUP_ORDER = ["prospecting", "layout", "sam", "agrprep", "agreement", "notes"] as const;
const GROUP_LABELS: Record<(typeof GROUP_ORDER)[number], string> = {
  prospecting: "Prospecting",
  layout: "Layout & negotiation",
  sam: "SAM",
  agrprep: "Agreement prep",
  agreement: "Agreement & registration",
  notes: "Notes",
};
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


export default function BulkSiteEditor() {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const toast = useToast();

  const stores = useQuery(api.stores.listStoresWithTasks, token ? { token } : "skip");
  const updateStore = useMutation(api.stores.updateStore);
  const deleteStore = useMutation(api.stores.deleteStore);
  const updateTaskTimeline = useMutation(api.tasks.updateTaskTimeline);
  const toggleTaskComplete = useMutation(api.tasks.toggleTaskComplete);

  const [forms, setForms] = useState<Record<string, RowForm>>({});
  const [seededStores, setSeededStores] = useState<typeof stores>(undefined);
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set(GROUP_ORDER));
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; text: string }>({ kind: "idle", text: "" });
  const [popover, setPopover] = useState<{ storeDocId: string; taskId: string; label: string; dept: string } | null>(null);
  const [popDate, setPopDate] = useState("");
  const [popReason, setPopReason] = useState("");
  const [popLoading, setPopLoading] = useState(false);
  const [popError, setPopError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StoreRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";
  const canEditSite = isAdmin || user?.department === "BD";

  // Seed local editable form state for any store not yet represented. This is
  // React's documented pattern for deriving state from a changed query result.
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
    return <PageSkeleton variant="table" />;
  }

  const filtered = stores.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return s.storeId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.locationDetails.city.toLowerCase().includes(q);
  });

  const toggleGroup = (name: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };
  const groupOpen = (g: string) => openGroups.has(g);

  const updateField = (storeDocId: string, field: TextField, value: string) => {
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
        bdPipelinePayload[k] = k === "agreementRegistration" ? v || undefined : v ? fromDateInput(v) : undefined;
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
        relocationOrNew: (form.relocationOrNew || undefined) as "New" | "Relocation" | undefined,
        carpetArea: form.carpetArea ? Number(form.carpetArea) : undefined,
        covers: form.covers ? Number(form.covers) : undefined,
        rentalNotes: form.rentalNotes.trim() || undefined,
        samAds: form.samAds.trim() || undefined,
        remark: form.remark.trim() || undefined,
        targetDoo: form.targetDoo ? fromDateInput(form.targetDoo) : "",
        bdPipeline: bdPipelinePayload as never,
      });
      setStatus({ kind: "saved", text: "All changes saved." });
    } catch (err: unknown) {
      setStatus({ kind: "error", text: errorText(err, "Failed to save.") });
    }
  };

  const canEditTask = (store: StoreRow, dept: string) => {
    if (store.status === "OPENED" || store.status === "DROPPED") return false;
    return isAdmin || user?.department === dept;
  };

  const openPopover = (store: StoreRow, task: TaskRow, col: { dept: string; label: string }) => {
    if (!canEditTask(store, col.dept)) return;
    setPopError("");
    setPopDate(toDateInput(task.currentClosureDate));
    setPopReason("");
    setPopover({ storeDocId: store._id, taskId: task._id, label: col.label, dept: col.dept });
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
    } catch (err: unknown) {
      setPopError(errorText(err, "Failed to update."));
    } finally {
      setPopLoading(false);
    }
  };

  const toggleComplete = async (store: StoreRow, task: TaskRow) => {
    if (!token || !canEditTask(store, task.department)) return;
    try {
      await toggleTaskComplete({ token, taskId: task._id });
    } catch (err: unknown) {
      setStatus({ kind: "error", text: errorText(err, "Failed to toggle.") });
    }
  };

  const confirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStore({ token, storeId: deleteTarget._id });
      toast({ tone: "ok", text: `${deleteTarget.storeId} deleted.` });
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast({ tone: "error", text: errorText(err, "Failed to delete.") });
    } finally {
      setDeleting(false);
    }
  };

  const saveTone = status.kind === "error" ? "late" : status.kind === "saving" ? "risk" : "ok";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <PageHeader
        title="Bulk edit sites"
        subtitle="Spreadsheet view of every site. A cell saves when you leave it."
        actions={
          <>
            {status.kind !== "idle" && (
              <span role="status" aria-live="polite">
                <Tag tone={saveTone} icon={status.kind === "saved" ? CheckCircle2 : status.kind === "error" ? AlertTriangle : undefined}>
                  {status.text}
                </Tag>
              </span>
            )}
            <Input
              type="search"
              icon={Search}
              aria-label="Search stores"
              placeholder="Search by ID, name or city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 260, height: 40 }}
            />
            {canEditSite && (
              <Button as="link" to="/dashboard/stores/new" variant="primary" icon={Plus}>
                New site
              </Button>
            )}
          </>
        }
      />

      {!isAdmin && user?.department && (
        <Banner tone="info">
          Editing as {user.department}. Only your department&apos;s task dates can be changed
          {canEditSite ? "" : "; site fields are read-only"}.
        </Banner>
      )}

      <div role="group" aria-label="Column groups" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <span className="t-sm muted" style={{ marginRight: 4 }}>
          <span className="mono" style={{ color: "var(--ink)", fontWeight: 600 }}>{filtered.length}</span> of{" "}
          <span className="mono">{stores.length}</span> sites
        </span>
        {GROUP_ORDER.map((g) => (
          <FilterChip key={g} selected={groupOpen(g)} onClick={() => toggleGroup(g)}>
            {GROUP_LABELS[g]}
          </FilterChip>
        ))}
      </div>

      <div className="bulk-grid-scroll">
        <table className="bulk-grid">
          <thead>
            <tr className="bg-grouprow">
              <th className="bg-frozen bg-col-id" rowSpan={2}>Store ID</th>
              <th className="bg-frozen bg-col-name" rowSpan={2}>Name</th>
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
              <th className="bg-frozen-right" rowSpan={2}><span className="sr-only">Actions</span></th>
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
              return (
                <BulkRow
                  key={store._id}
                  store={store}
                  form={form}
                  disabled={!canEditSite}
                  openGroups={openGroups}
                  updateField={updateField}
                  updateBdField={updateBdField}
                  saveRow={saveRow}
                  canEditTask={canEditTask}
                  openPopover={openPopover}
                  toggleComplete={toggleComplete}
                  onDelete={() => setDeleteTarget(store)}
                  onOpenEditor={() => navigate(`/dashboard/stores/${store._id}/edit`)}
                  isAdmin={isAdmin}
                />
              );
            })}
          </tbody>
        </table>
      </div>

      {filtered.length === 0 && (
        <Card padded={false}>
          <EmptyState icon={Search} title="No sites match your search" body="Try another store ID, name or city." />
        </Card>
      )}

      {/* Reason dialog for a task date */}
      <Modal
        open={!!popover}
        onClose={() => setPopover(null)}
        title={popover ? `Change ${popover.label}` : ""}
        description={
          popover
            ? `Changing a ${popover.dept.replace("_", " ")} task date is logged to this site's snag log, so a reason is required.`
            : undefined
        }
        busy={popLoading}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPopover(null)} disabled={popLoading}>
              Cancel
            </Button>
            <Button variant="primary" onClick={saveTaskDate} loading={popLoading}>
              Save and log change
            </Button>
          </>
        }
      >
        {popError && <Banner tone="late">{popError}</Banner>}
        <Field label="New closure date" htmlFor="bulk-date" required>
          <Input id="bulk-date" type="date" value={popDate} onChange={(e) => setPopDate(e.target.value)} />
        </Field>
        <Field label="Reason for change" htmlFor="bulk-reason" required>
          <Textarea
            id="bulk-reason"
            rows={3}
            placeholder="e.g. Vendor delay on final inspection"
            value={popReason}
            onChange={(e) => setPopReason(e.target.value)}
          />
        </Field>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={deleteTarget ? `Delete ${deleteTarget.name}?` : ""}
        body={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name} (${deleteTarget.storeId})? This removes all its tasks, snag history and the NSO docket. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete site"
        tone="danger"
        requireText={deleteTarget?.storeId}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ─── Group header cell ──────────────────────────────────────────
function GroupHeader({
  name, label, open, onToggle, colSpan,
}: { name: string; label: string; open: boolean; onToggle: (n: string) => void; colSpan: number }) {
  return (
    <th colSpan={open ? colSpan : 1} className="bg-group-toggle" onClick={() => onToggle(name)} aria-expanded={open}>
      <span style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer", userSelect: "none" }}>
        <ChevronRight aria-hidden="true" className={open ? "rotate-90" : ""} style={{ width: 12, height: 12 }} />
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
  store: StoreRow;
  form: RowForm;
  disabled: boolean;
  openGroups: Set<string>;
  updateField: (id: string, field: TextField, value: string) => void;
  updateBdField: (id: string, key: string, value: string) => void;
  saveRow: (id: string) => void;
  canEditTask: (store: StoreRow, dept: string) => boolean;
  openPopover: (store: StoreRow, task: TaskRow, col: { dept: string; label: string }) => void;
  toggleComplete: (store: StoreRow, task: TaskRow) => void;
  onDelete: () => void;
  onOpenEditor: () => void;
  isAdmin: boolean;
}) {
  const id = store._id;
  const cell = (field: TextField, mono = false) => (
    <input
      className={`bulk-cell${mono ? " font-mono" : ""}`}
      aria-label={field}
      value={form[field]}
      disabled={disabled}
      onChange={(e) => updateField(id, field, e.target.value)}
      onBlur={() => saveRow(id)}
    />
  );
  const dateCell = (field: string) => (
    <input
      type="date"
      aria-label={field}
      className="bulk-cell font-mono"
      value={form.bdPipeline[field] || ""}
      disabled={disabled}
      onChange={(e) => updateBdField(id, field, e.target.value)}
      onBlur={() => saveRow(id)}
    />
  );
  const select = (field: TextField, options: { value: string; label: string }[]) => (
    <select
      className="bulk-cell"
      aria-label={field}
      value={form[field]}
      disabled={disabled}
      onChange={(e) => updateField(id, field, e.target.value)}
      onBlur={() => saveRow(id)}
    >
      <option value="">—</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  return (
    <tr>
      <td className="bg-frozen bg-col-id">{cell("storeId", true)}</td>
      <td className="bg-frozen bg-col-name">{cell("name")}</td>
      <td className="bg-frozen bg-col-status" style={{ padding: "0 10px" }}>
        <button
          type="button"
          onClick={onOpenEditor}
          title="Manage stage in full editor"
          aria-label={`${store.name}: ${formatStatus(store.status)}. Open full editor`}
          style={{ background: "none", border: 0, padding: 0, cursor: "pointer" }}
        >
          <StatusChip status={store.status} />
        </button>
      </td>
      {LOCATION_FIELDS.map(([k]) => <td key={k}>{cell(k as TextField, k === "pincode")}</td>)}
      <td>{select("assetType", ASSET_TYPES.map((t) => ({ value: t, label: t })))}</td>
      <td>{select("storeConcept", STORE_CONCEPTS.map((t) => ({ value: t, label: t })))}</td>
      <td>{cell("bdManager")}</td>
      <td>{select("relocationOrNew", [{ value: "New", label: "New" }, { value: "Relocation", label: "Relocation" }])}</td>
      <td>{cell("carpetArea", true)}</td>
      <td>{cell("covers", true)}</td>

      {openGroups.has("prospecting") && PROSPECTING_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("layout") && LAYOUT_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("sam") && SAM_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("agrprep") && AGRPREP_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
      {openGroups.has("agreement") && (
        <>
          {AGREEMENT_FIELDS.map(([k]) => <td key={k}>{dateCell(k)}</td>)}
          <td>
            <select
              className="bulk-cell"
              aria-label="agreementRegistration"
              value={form.bdPipeline.agreementRegistration}
              disabled={disabled}
              onChange={(e) => updateBdField(id, "agreementRegistration", e.target.value)}
              onBlur={() => saveRow(id)}
            >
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
        <input
          type="date"
          aria-label="Target opening date"
          className="bulk-cell font-mono"
          value={form.targetDoo}
          disabled={disabled}
          onChange={(e) => updateField(id, "targetDoo", e.target.value)}
          onBlur={() => saveRow(id)}
        />
      </td>
      <td><span className="bulk-cell-readonly">{toDateInput(store.actualProjectedDoo) || "—"}</span></td>
      {openGroups.has("notes") && NOTES_TEXT_FIELDS.map(([k]) => <td key={k}>{cell(k as TextField)}</td>)}

      {TASK_COLUMNS.map((col) => {
        const task = store.tasks.find((t) => t.department === col.dept && t.taskName === col.taskName);
        if (!task) return <td key={col.key}><span className="bulk-cell-readonly">—</span></td>;
        const editable = canEditTask(store, col.dept);
        const snagged = new Date(task.currentClosureDate) > new Date(task.statutoryDeadline);
        return (
          <td key={col.key}>
            <div className={`task-cell-inner${editable ? "" : " locked"}`}>
              <button
                type="button"
                className="task-toggle"
                disabled={!editable}
                onClick={() => toggleComplete(store, task)}
                aria-pressed={task.isCompleted}
                aria-label={`${task.isCompleted ? "Mark not done" : "Mark done"}: ${col.label}`}
                title={task.isCompleted ? "Mark incomplete" : "Mark complete"}
              >
                {task.isCompleted ? (
                  <CheckCircle2 aria-hidden="true" style={{ color: "var(--ok)" }} />
                ) : snagged ? (
                  <AlertTriangle aria-hidden="true" style={{ color: "var(--late)" }} />
                ) : editable ? (
                  <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: "50%", border: "2px solid var(--line-2)" }} />
                ) : (
                  <Lock aria-hidden="true" style={{ color: "var(--ink-3)" }} />
                )}
              </button>
              {editable ? (
                <button
                  type="button"
                  onClick={() => openPopover(store, task, col)}
                  aria-label={`Change ${col.label} date`}
                  style={{
                    background: "none", border: 0, padding: 0, cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 12,
                    color: task.isCompleted ? "var(--ink-3)" : snagged ? "var(--late)" : "var(--ink-2)",
                    textDecoration: task.isCompleted ? "line-through" : "none",
                  }}
                >
                  {toDateInput(task.currentClosureDate)}
                </button>
              ) : (
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: snagged ? "var(--late)" : "var(--ink-2)" }}>
                  {toDateInput(task.currentClosureDate)}
                </span>
              )}
            </div>
          </td>
        );
      })}

      <td className="bg-frozen-right">
        <div style={{ display: "flex", alignItems: "center", gap: 2, justifyContent: "center", padding: "0 6px" }}>
          <button type="button" className="row-icon-btn" title="Open full editor" aria-label={`Open full editor for ${store.storeId}`} onClick={onOpenEditor}>
            <ExternalLink aria-hidden="true" />
          </button>
          {isAdmin && (
            <button type="button" className="row-icon-btn danger" title="Delete site" aria-label={`Delete ${store.storeId}`} onClick={onDelete}>
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}
