import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus, getStatusBadgeClass } from "../lib/utils";
import type { Id } from "../../convex/_generated/dataModel";
import {
  ArrowLeft,
  Loader2,
  Upload,
  FileText,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Save,
} from "lucide-react";

// ─── Status funnel (excludes terminal DROPPED, which is a side-branch) ──
const STATUS_FLOW = [
  "PIPELINE",
  "LOI_SIGNED",
  "SAM_APPROVED",
  "AGREEMENT_SIGNED",
  "OPS_APPROVED",
  "UNDER_CONSTRUCTION",
  "HANDOVER_READY",
  "OPENED",
];

const NEXT_STATUS: Record<string, string> = {
  PIPELINE: "LOI_SIGNED",
  LOI_SIGNED: "SAM_APPROVED",
  AGREEMENT_SIGNED: "OPS_APPROVED",
  OPS_APPROVED: "UNDER_CONSTRUCTION",
};

const ASSET_TYPES = [
  "Airport",
  "Corporate",
  "Highway",
  "Hospital",
  "HS Cafe",
  "Mall",
  "Metro Station",
  "Shop in Shop",
  "University",
  "Kiosk",
];

const STORE_CONCEPTS = ["Full Dine in", "Grab & GO", "ZIP Cafe", "Kiosk", "Mall"];

function toDateInput(iso?: string): string {
  return iso ? iso.slice(0, 10) : "";
}
function fromDateInput(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

const EMPTY_BD_PIPELINE: Record<string, string> = {
  bdVisitDate: "",
  opsVisitDate: "",
  docVerificationDate: "",
  servicesAvailabilityDate: "",
  layoutInitiateDate: "",
  layoutClosureDate: "",
  bdNegotiationDate: "",
  lfrDocSubmittedDate: "",
  draftLoiSharedDate: "",
  showcashPreSamDate: "",
  preSamDate: "",
  firstProposedSamDate: "",
  samApprovalDate: "",
  loiDdrInitiateDate: "",
  sdrPlanDate: "",
  sdrReceivedDate: "",
  depositInitiateDate: "",
  agreementRevertLlDate: "",
  agreementClosureDate: "",
  ddrReportDate: "",
  agreementSigningLlDate: "",
  agreementSigningTwcDate: "",
  actualAgreementSignedDate: "",
  agreementRegistration: "",
  constructionPlanDate: "",
  constructionStartDate: "",
  handoverDate: "",
};

const EMPTY_FORM = {
  storeId: "",
  name: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  region: "",
  assetType: "",
  storeConcept: "",
  bdManager: "",
  relocationOrNew: "",
  carpetArea: "",
  covers: "",
  rentalNotes: "",
  samAds: "",
  remark: "",
  targetDoo: "",
  bdPipeline: { ...EMPTY_BD_PIPELINE },
};

const REGIONS = ["North", "South", "East", "West", "Central"];

const PROSPECTING_FIELDS: [string, string][] = [
  ["bdVisitDate", "BD Visit"],
  ["opsVisitDate", "Ops Visit"],
  ["docVerificationDate", "Document Verification"],
  ["servicesAvailabilityDate", "Services Availability"],
];
const LAYOUT_NEGOTIATION_FIELDS: [string, string][] = [
  ["layoutInitiateDate", "Layout Initiate"],
  ["layoutClosureDate", "Layout Closure"],
  ["bdNegotiationDate", "BD Negotiation"],
  ["lfrDocSubmittedDate", "LFR Doc Submitted"],
  ["draftLoiSharedDate", "Draft LOI / Agreement Shared"],
];
const SAM_FIELDS: [string, string][] = [
  ["showcashPreSamDate", "Showcase P&L in Pre-SAM"],
  ["preSamDate", "Pre-SAM"],
  ["firstProposedSamDate", "First Proposed in SAM"],
  ["samApprovalDate", "SAM Approval"],
];
const AGREEMENT_PREP_FIELDS: [string, string][] = [
  ["loiDdrInitiateDate", "LOI / DDR Initiate"],
  ["sdrPlanDate", "SDR Planned"],
  ["sdrReceivedDate", "SDR Report Received"],
  ["depositInitiateDate", "Deposit Initiate"],
];
const AGREEMENT_FIELDS: [string, string][] = [
  ["agreementRevertLlDate", "Agreement Revert (LL)"],
  ["agreementClosureDate", "Agreement Closure"],
  ["ddrReportDate", "DDR Report"],
  ["agreementSigningLlDate", "Agreement Signing (LL)"],
  ["agreementSigningTwcDate", "Agreement Signing (TWC)"],
  ["actualAgreementSignedDate", "Actual Agreement Signed"],
];
const CONSTRUCTION_FIELDS: [string, string][] = [
  ["constructionPlanDate", "Construction Plan"],
  ["constructionStartDate", "Construction Start"],
  ["handoverDate", "Handover"],
];

export default function SiteEditor() {
  const { storeId } = useParams<{ storeId: string }>();
  const isEdit = !!storeId;
  const navigate = useNavigate();
  const { token, user } = useAuth();

  const store = useQuery(
    api.stores.getStore,
    isEdit && token ? { token, storeId: storeId as Id<"stores"> } : "skip"
  );

  const createSite = useMutation(api.stores.createSite);
  const updateStore = useMutation(api.stores.updateStore);
  const updateStatus = useMutation(api.stores.updateStatus);
  const signAgreement = useMutation(api.stores.signAgreement);
  const markDropped = useMutation(api.stores.markDropped);
  const deleteStore = useMutation(api.stores.deleteStore);
  const generateUploadUrl = useMutation(api.stores.generateUploadUrl);

  const [form, setForm] = useState(EMPTY_FORM);
  const [docketFile, setDocketFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [dropForm, setDropForm] = useState({ date: "", reason: "" });
  const [showDropForm, setShowDropForm] = useState(false);

  const canEdit = user?.department === "Admin" || user?.department === "BD";
  const isAdmin =
    user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";

  // Seed form when editing an existing store — only once per store, so that
  // live query updates (e.g. from clicking a status-transition button) don't
  // clobber whatever the user is mid-editing in the rest of the form.
  const seededForRef = useRef<string | null>(null);
  useEffect(() => {
    if (isEdit && store && seededForRef.current !== store._id) {
      seededForRef.current = store._id;
      const seededPipeline = { ...EMPTY_BD_PIPELINE };
      for (const [k, v] of Object.entries(store.bdPipeline || {})) {
        seededPipeline[k] = k === "agreementRegistration" ? (v as string) || "" : toDateInput(v as string);
      }
      setForm({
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
        bdPipeline: seededPipeline,
      });
    }
  }, [isEdit, store]);

  const updateField = (field: string, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));
  const updateBdField = (key: string, value: string) =>
    setForm((f) => ({ ...f, bdPipeline: { ...f.bdPipeline, [key]: value } }));

  if (!canEdit) {
    return (
      <div className="glass-card-static p-8 text-center max-w-lg mx-auto mt-12">
        <h2 className="text-xl font-bold text-red-400 mb-2">Access Denied</h2>
        <p className="text-sm text-gray-500">
          Only Business Development (BD) officers and Administrators can create or edit sites.
        </p>
      </div>
    );
  }

  if (isEdit && store === undefined) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isEdit && store === null) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Site not found.</p>
        <button className="btn-ghost mt-4" onClick={() => navigate("/dashboard/stores")}>
          Back to Stores
        </button>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!token) return;
    if (
      !form.storeId.trim() ||
      !form.name.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.state.trim() ||
      !form.pincode.trim()
    ) {
      setError("Store ID, name, and full address are required.");
      return;
    }
    setError("");
    setSaved(false);
    setLoading(true);
    try {
      let nsoDocketStorageId: string | undefined;
      if (docketFile) {
        const uploadUrl = await generateUploadUrl({ token });
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": docketFile.type },
          body: docketFile,
        });
        if (!res.ok) throw new Error("Failed to upload NSO docket.");
        const json = await res.json();
        nsoDocketStorageId = json.storageId;
      }

      const bdPipelinePayload: Record<string, string | undefined> = {};
      for (const [k, v] of Object.entries(form.bdPipeline)) {
        bdPipelinePayload[k] = k === "agreementRegistration" ? v || undefined : v ? fromDateInput(v) : undefined;
      }

      const basePayload = {
        token,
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
      };

      if (isEdit) {
        await updateStore({
          ...basePayload,
          storeId: storeId as Id<"stores">,
          newStoreId: form.storeId.toUpperCase().trim(),
          ...(nsoDocketStorageId ? { nsoDocketStorageId: nsoDocketStorageId as any } : {}),
        });
        setSaved(true);
        setDocketFile(null);
      } else {
        const newId = await createSite({
          ...basePayload,
          storeId: form.storeId.toUpperCase().trim(),
          nsoDocketStorageId: nsoDocketStorageId as any,
        });
        navigate(`/dashboard/stores/${newId}/edit`);
      }
    } catch (err: any) {
      setError(err?.data || err?.message || "Failed to save.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdvance = async () => {
    if (!token || !store) return;
    const next = NEXT_STATUS[store.status];
    if (!next) return;
    setLoading(true);
    setError("");
    try {
      await updateStatus({ token, storeId: store._id, newStatus: next });
    } catch (err: any) {
      setError(err?.data || err?.message || "Failed to advance status.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignAgreement = async () => {
    if (!token || !store) return;
    if (!form.targetDoo) {
      setError("Set a Target Opening Date (Construction & Handover section) before signing the agreement.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await signAgreement({ token, storeId: store._id, targetDoo: fromDateInput(form.targetDoo) });
    } catch (err: any) {
      setError(err?.data || err?.message || "Failed to sign agreement.");
    } finally {
      setLoading(false);
    }
  };

  const handleMarkDropped = async () => {
    if (!token || !store) return;
    if (!dropForm.date || !dropForm.reason.trim()) {
      setError("Dropped date and reason are required.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await markDropped({
        token,
        storeId: store._id,
        droppedDate: fromDateInput(dropForm.date),
        droppedReason: dropForm.reason.trim(),
      });
      setShowDropForm(false);
    } catch (err: any) {
      setError(err?.data || err?.message || "Failed to mark as dropped.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !store) return;
    if (
      !window.confirm(
        `Permanently delete "${store.name}" (${store.storeId})? This removes all its tasks, snag history, and the NSO docket. This cannot be undone.`
      )
    )
      return;
    setLoading(true);
    try {
      await deleteStore({ token, storeId: store._id });
      navigate("/dashboard/stores");
    } catch (err: any) {
      setError(err?.data || err?.message || "Failed to delete store.");
      setLoading(false);
    }
  };

  const statusIdx = store ? STATUS_FLOW.indexOf(store.status) : -1;

  return (
    <div className="max-w-4xl mx-auto">
      <button
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-white mb-6 transition-colors"
        onClick={() => navigate(isEdit ? `/dashboard/stores/${storeId}` : "/dashboard/stores")}
      >
        <ArrowLeft className="w-4 h-4" />
        {isEdit ? "Back to Store" : "Back to Stores"}
      </button>

      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
            {isEdit ? store!.name : "New Site"}
          </h1>
          <p className="text-sm text-gray-500">
            {isEdit
              ? "Edit every detail of this site in one place."
              : "Create a new site. Only basic identity is required — everything else can be filled in now or later."}
          </p>
        </div>
        {isEdit && store && (
          <span className={getStatusBadgeClass(store.status)}>{formatStatus(store.status)}</span>
        )}
      </div>

      {/* ─── Identity & Location ─────────────────────────────── */}
      <Section title="Identity & Location">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="input-label">Store ID</label>
            <input
              className="input-field uppercase font-mono"
              style={{ fontFamily: "var(--font-mono)" }}
              placeholder="e.g., BLR-CAFE-05"
              value={form.storeId}
              onChange={(e) => updateField("storeId", e.target.value.toUpperCase())}
              required
            />
          </div>
          <div>
            <label className="input-label">Store Name</label>
            <input
              className="input-field"
              placeholder="e.g., Indiranagar 100ft Rd"
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
          <div>
            <label className="input-label">Region</label>
            <select
              className="input-field"
              value={form.region}
              onChange={(e) => updateField("region", e.target.value)}
            >
              <option value="">—</option>
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="input-label">Asset Type</label>
            <select
              className="input-field"
              value={form.assetType}
              onChange={(e) => updateField("assetType", e.target.value)}
            >
              <option value="">—</option>
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="input-label">Store Concept</label>
            <select
              className="input-field"
              value={form.storeConcept}
              onChange={(e) => updateField("storeConcept", e.target.value)}
            >
              <option value="">—</option>
              {STORE_CONCEPTS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="input-label">BD Manager</label>
            <input
              className="input-field"
              placeholder="Deal owner"
              value={form.bdManager}
              onChange={(e) => updateField("bdManager", e.target.value)}
            />
          </div>
          <div>
            <label className="input-label">Relocation / New</label>
            <select
              className="input-field"
              value={form.relocationOrNew}
              onChange={(e) => updateField("relocationOrNew", e.target.value)}
            >
              <option value="">—</option>
              <option value="New">New</option>
              <option value="Relocation">Relocation</option>
            </select>
          </div>
        </div>

        <div className="mb-4">
          <label className="input-label">Address</label>
          <input
            className="input-field"
            placeholder="Full street address"
            value={form.address}
            onChange={(e) => updateField("address", e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label className="input-label">City</label>
            <input
              className="input-field"
              value={form.city}
              onChange={(e) => updateField("city", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="input-label">State</label>
            <input
              className="input-field"
              value={form.state}
              onChange={(e) => updateField("state", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="input-label">Pincode</label>
            <input
              className="input-field"
              value={form.pincode}
              onChange={(e) => updateField("pincode", e.target.value)}
              required
            />
          </div>
          <div>
            <label className="input-label">Carpet Area (sqft)</label>
            <input
              type="number"
              className="input-field"
              value={form.carpetArea}
              onChange={(e) => updateField("carpetArea", e.target.value)}
            />
          </div>
          <div>
            <label className="input-label">Covers</label>
            <input
              type="number"
              className="input-field"
              value={form.covers}
              onChange={(e) => updateField("covers", e.target.value)}
            />
          </div>
        </div>
      </Section>

      {/* ─── Pipeline Status + Stage Actions (edit mode only) ─── */}
      {isEdit && store && (
        <Section title="Pipeline Status">
          {store.status === "DROPPED" ? (
            <div className="flex items-center gap-2 text-sm text-gray-400 bg-white/5 border border-white/5 rounded-xl p-4">
              <AlertTriangle className="w-4 h-4 text-gray-500 shrink-0" />
              Dropped on {formatIST(store.droppedDate || "")} — {store.droppedReason || "No reason recorded."}
            </div>
          ) : (
            <>
              <StatusStepper currentIdx={statusIdx} />

              <div className="mt-4 flex items-center gap-3 flex-wrap">
                {store.status === "SAM_APPROVED" ? (
                  <button className="btn-primary" onClick={handleSignAgreement} disabled={loading}>
                    Sign Agreement & Generate Tasks
                  </button>
                ) : NEXT_STATUS[store.status] ? (
                  <button className="btn-primary" onClick={handleAdvance} disabled={loading}>
                    Advance to {formatStatus(NEXT_STATUS[store.status])}
                  </button>
                ) : (
                  <p className="text-xs text-gray-500">
                    Status now progresses automatically as department tasks are completed.
                  </p>
                )}
              </div>

              {showDropForm ? (
                <div className="mt-4 p-4 rounded-xl border border-red-500/20 bg-red-500/5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="input-label">Dropped Date</label>
                      <input
                        type="date"
                        className="input-field"
                        value={dropForm.date}
                        onChange={(e) => setDropForm((d) => ({ ...d, date: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="input-label">Reason</label>
                    <textarea
                      className="input-field"
                      value={dropForm.reason}
                      onChange={(e) => setDropForm((d) => ({ ...d, reason: e.target.value }))}
                    />
                  </div>
                  <div className="flex gap-3">
                    <button className="btn-ghost flex-1" onClick={() => setShowDropForm(false)}>
                      Cancel
                    </button>
                    <button
                      className="btn-primary flex-1 bg-gradient-to-r from-red-600 to-red-500"
                      onClick={handleMarkDropped}
                      disabled={loading}
                    >
                      Confirm Drop
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  className="text-xs text-red-400 hover:text-red-300 mt-4 flex items-center gap-1.5"
                  onClick={() => setShowDropForm(true)}
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Mark as Dropped
                </button>
              )}
            </>
          )}
        </Section>
      )}

      {/* ─── BD Funnel Timeline ─────────────────────────────────── */}
      <Section title="BD Funnel Timeline" subtitle="Prospecting through to SAM approval.">
        <SubGroup label="Prospecting">
          <DateFieldGrid fields={PROSPECTING_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        </SubGroup>
        <SubGroup label="Layout & Negotiation">
          <DateFieldGrid fields={LAYOUT_NEGOTIATION_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        </SubGroup>
        <SubGroup label="SAM">
          <DateFieldGrid fields={SAM_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        </SubGroup>
        <SubGroup label="Agreement Prep" last>
          <DateFieldGrid fields={AGREEMENT_PREP_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        </SubGroup>
      </Section>

      {/* ─── Agreement & Registration ───────────────────────────── */}
      <Section title="Agreement & Registration">
        <DateFieldGrid fields={AGREEMENT_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        <div className="mt-4 max-w-xs">
          <label className="input-label">Agreement Registration</label>
          <select
            className="input-field"
            value={form.bdPipeline.agreementRegistration}
            onChange={(e) => updateBdField("agreementRegistration", e.target.value)}
          >
            <option value="">—</option>
            <option value="Yes">Yes</option>
            <option value="No">No</option>
            <option value="Notarized">Notarized</option>
          </select>
        </div>
      </Section>

      {/* ─── Construction & Handover ────────────────────────────── */}
      <Section title="Construction & Handover">
        <DateFieldGrid fields={CONSTRUCTION_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label className="input-label">Target Opening Date (Tentative)</label>
            <input
              type="date"
              className="input-field"
              value={form.targetDoo}
              onChange={(e) => updateField("targetDoo", e.target.value)}
            />
          </div>
          {isEdit && store && (
            <div>
              <label className="input-label">Projected Opening (computed)</label>
              <div className="input-field flex items-center text-gray-400" style={{ fontFamily: "var(--font-mono)" }}>
                {formatIST(store.actualProjectedDoo)}
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* ─── NSO Docket ──────────────────────────────────────────── */}
      <Section title="NSO Docket" subtitle="Site assessment PDF, visible to all departments.">
        {isEdit && store?.nsoDocketUrl && (
          <a
            href={store.nsoDocketUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost inline-flex items-center gap-2 text-xs mb-3"
          >
            <FileText className="w-3.5 h-3.5" /> View Current Docket
          </a>
        )}
        <label
          htmlFor="site-docket"
          className="input-field flex items-center gap-2 cursor-pointer text-gray-400 hover:text-white transition-colors"
        >
          <Upload className="w-4 h-4 shrink-0" />
          {docketFile ? (
            <span className="text-white truncate">{docketFile.name}</span>
          ) : (
            <span>{isEdit && store?.nsoDocketUrl ? "Choose a replacement PDF…" : "Choose the NSO docket PDF…"}</span>
          )}
        </label>
        <input
          id="site-docket"
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            if (file && file.type !== "application/pdf") {
              setError("NSO docket must be a PDF file.");
              return;
            }
            setError("");
            setDocketFile(file);
          }}
        />
      </Section>

      {/* ─── Rental & Remarks ────────────────────────────────────── */}
      <Section title="Rental & Remarks">
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="input-label">Rental Notes</label>
            <textarea
              className="input-field"
              rows={2}
              placeholder="e.g., MG 2,00,000 + Taxes, 15% escalation every 3 years..."
              value={form.rentalNotes}
              onChange={(e) => updateField("rentalNotes", e.target.value)}
            />
          </div>
          <div className="max-w-xs">
            <label className="input-label">SAM ADS (Avg. Daily Sales)</label>
            <input
              className="input-field"
              placeholder="e.g., 72,375"
              value={form.samAds}
              onChange={(e) => updateField("samAds", e.target.value)}
            />
          </div>
          <div>
            <label className="input-label">Remark</label>
            <textarea
              className="input-field"
              rows={2}
              value={form.remark}
              onChange={(e) => updateField("remark", e.target.value)}
            />
          </div>
        </div>
      </Section>

      {/* ─── Danger Zone ─────────────────────────────────────────── */}
      {isEdit && isAdmin && store && (
        <Section title="Danger Zone">
          <button
            onClick={handleDelete}
            disabled={loading}
            className="btn-ghost text-red-400 hover:text-red-300 flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" /> Delete This Site Permanently
          </button>
        </Section>
      )}

      {/* ─── Save Bar ────────────────────────────────────────────── */}
      <div className="glass-card p-6 flex items-center justify-between gap-4 flex-wrap">
        <div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          {saved && !error && (
            <p className="text-sm text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Changes saved.
            </p>
          )}
        </div>
        <button className="btn-primary px-8 flex items-center gap-2" onClick={handleSubmit} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isEdit ? "Save Changes" : "Create Site"}
        </button>
      </div>
    </div>
  );
}

// ─── Local presentational helpers ──────────────────────────────────
function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-card-static p-6 mb-6">
      <h2 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
        {title}
      </h2>
      <p className="text-xs text-gray-500 mb-4">{subtitle || " "}</p>
      {children}
    </div>
  );
}

function SubGroup({ label, last, children }: { label: string; last?: boolean; children: React.ReactNode }) {
  return (
    <div className={last ? "" : "mb-5 pb-5 border-b border-white/5"}>
      <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-2.5">{label}</p>
      {children}
    </div>
  );
}

function DateFieldGrid({
  fields,
  values,
  onChange,
}: {
  fields: [string, string][];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {fields.map(([key, label]) => (
        <div key={key}>
          <label className="input-label">{label}</label>
          <input
            type="date"
            className="input-field"
            value={values[key] || ""}
            onChange={(e) => onChange(key, e.target.value)}
          />
        </div>
      ))}
    </div>
  );
}

function StatusStepper({ currentIdx }: { currentIdx: number }) {
  return (
    <div className="flex items-center overflow-x-auto pb-2 -mx-1 px-1">
      {STATUS_FLOW.map((s, i) => (
        <div key={s} className="flex items-center shrink-0">
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold border shrink-0 ${
                i < currentIdx
                  ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                  : i === currentIdx
                  ? "text-white bg-gradient-to-r from-indigo-500 to-violet-500 border-transparent"
                  : "text-gray-500 bg-white/5 border-white/5"
              }`}
            >
              {i < currentIdx ? <CheckCircle2 className="w-3.5 h-3.5" /> : i + 1}
            </div>
            <span
              className={`text-[9px] text-center w-16 leading-tight ${
                i === currentIdx ? "text-white font-semibold" : "text-gray-600"
              }`}
            >
              {formatStatus(s)}
            </span>
          </div>
          {i < STATUS_FLOW.length - 1 && (
            <div className={`h-[2px] w-6 md:w-10 mx-1 mb-4 shrink-0 ${i < currentIdx ? "bg-indigo-500" : "bg-white/5"}`} />
          )}
        </div>
      ))}
    </div>
  );
}
