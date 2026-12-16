import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "convex/react";
import { AlertTriangle, CircleCheck, FileText, Store as StoreIcon, Trash2, Upload } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { formatIST, formatStatus } from "../lib/utils";
import { PageHeader } from "../components/ui/PageHeader";
import { PageSkeleton } from "../components/ui/PageSkeleton";
import { NoAccess } from "../components/ui/NoAccess";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Field } from "../components/ui/Field";
import { Input, Select, Textarea } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { StageStepper } from "../components/ui/StageStepper";
import { StatusChip } from "../components/ui/StatusChip";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState } from "../components/ui/EmptyState";
import { useToast } from "../components/ui/useToast";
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


const SECTIONS = [
  { id: "sec-identity", label: "Identity & location" },
  { id: "sec-stage", label: "Stage", editOnly: true },
  { id: "sec-funnel", label: "BD funnel dates" },
  { id: "sec-agreement", label: "Agreement & registration" },
  { id: "sec-construction", label: "Construction & opening" },
  { id: "sec-docket", label: "NSO docket" },
  { id: "sec-remarks", label: "Rental & remarks" },
  { id: "sec-danger", label: "Danger zone", adminOnly: true, editOnly: true },
];

const FIELD_GRID = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 16 } as const;

export default function SiteEditor() {
  const { storeId } = useParams<{ storeId: string }>();
  const isEdit = !!storeId;
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const toast = useToast();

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
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canEdit = user?.department === "Admin" || user?.department === "BD";
  const isAdmin =
    user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";

  // Seed form when editing an existing store, only once per store, so live
  // query updates don't clobber what the user is typing.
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

  const updateField = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));
  const updateBdField = (key: string, value: string) =>
    setForm((f) => ({ ...f, bdPipeline: { ...f.bdPipeline, [key]: value } }));

  if (!canEdit) {
    return <NoAccess body="Only Business Development and Admin can create or edit sites." />;
  }

  if (isEdit && store === undefined) {
    return <PageSkeleton variant="detail" />;
  }

  if (isEdit && store === null) {
    return (
      <Card>
        <EmptyState
          icon={StoreIcon}
          title="Store not found"
          body="It may have been deleted."
          action={
            <Button as="link" to="/dashboard/stores" variant="secondary">
              Back to stores
            </Button>
          }
        />
      </Card>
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
        relocationOrNew: (form.relocationOrNew || undefined) as "New" | "Relocation" | undefined,
        carpetArea: form.carpetArea ? Number(form.carpetArea) : undefined,
        covers: form.covers ? Number(form.covers) : undefined,
        rentalNotes: form.rentalNotes.trim() || undefined,
        samAds: form.samAds.trim() || undefined,
        remark: form.remark.trim() || undefined,
        targetDoo: form.targetDoo ? fromDateInput(form.targetDoo) : "",
        bdPipeline: bdPipelinePayload as never,
      };

      if (isEdit) {
        await updateStore({
          ...basePayload,
          storeId: storeId as Id<"stores">,
          newStoreId: form.storeId.toUpperCase().trim(),
          ...(nsoDocketStorageId ? { nsoDocketStorageId: nsoDocketStorageId as Id<"_storage"> } : {}),
        });
        setSaved(true);
        setDocketFile(null);
      } else {
        const newId = await createSite({
          ...basePayload,
          storeId: form.storeId.toUpperCase().trim(),
          nsoDocketStorageId: nsoDocketStorageId as Id<"_storage"> | undefined,
        });
        navigate(`/dashboard/stores/${newId}/edit`);
      }
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      setError(String(e?.data || e?.message || "Failed to save."));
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
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      setError(String(e?.data || e?.message || "Failed to advance status."));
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
      toast({ tone: "ok", text: "Agreement signed. Department tasks created." });
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      setError(String(e?.data || e?.message || "Failed to sign agreement."));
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
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      setError(String(e?.data || e?.message || "Failed to mark as dropped."));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !store) return;
    setLoading(true);
    try {
      await deleteStore({ token, storeId: store._id });
      navigate("/dashboard/stores");
    } catch (err: unknown) {
      const e = err as { data?: unknown; message?: string };
      setError(String(e?.data || e?.message || "Failed to delete store."));
      setLoading(false);
      setDeleteOpen(false);
    }
  };

  const sectionVisible = (s: (typeof SECTIONS)[number]) =>
    (!s.editOnly || isEdit) && (!s.adminOnly || (isEdit && isAdmin));
  const backTo = isEdit ? `/dashboard/stores/${storeId}` : "/dashboard/stores";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader
        title={isEdit && store ? store.name : "New site"}
        subtitle={
          isEdit
            ? "Edit every detail of this site in one place."
            : "Create a new site. Only basic identity is required. Everything else can be filled in now or later."
        }
        crumb={{ to: backTo, label: isEdit ? "Back to store" : "Back to stores" }}
        actions={
          <>
            {isEdit && store && (
              <>
                <span className="id">{store.storeId}</span>
                <StatusChip status={store.status} />
              </>
            )}
            <Button variant="primary" icon={CircleCheck} loading={loading} onClick={handleSubmit}>
              {isEdit ? "Save changes" : "Create site"}
            </Button>
          </>
        }
      />

      <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        <nav aria-label="Sections" className="hidden lg:block" style={{ width: 200, flex: "none", position: "sticky", top: 88 }}>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
            {SECTIONS.filter(sectionVisible).map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="t-sm soft" style={{ display: "block", padding: "8px 10px", borderRadius: 8 }}>
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Identity & location */}
          <section id="sec-identity" style={{ scrollMarginTop: 88 }}>
            <Card title="Identity & location">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
                <TextInput
                  id="se-storeId"
                  label="Store ID"
                  required
                  mono
                  uppercase
                  placeholder="e.g., BLR-CAFE-05"
                  value={form.storeId}
                  onChange={(v) => updateField("storeId", v.toUpperCase())}
                />
                <TextInput
                  id="se-name"
                  label="Store name"
                  required
                  placeholder="e.g., Indiranagar 100ft Rd"
                  value={form.name}
                  onChange={(v) => updateField("name", v)}
                />
              </div>
              <div style={{ ...FIELD_GRID, marginTop: 16 }}>
                <SelectField id="se-region" label="Region" value={form.region} options={REGIONS} onChange={(v) => updateField("region", v)} />
                <SelectField id="se-asset" label="Asset type" value={form.assetType} options={ASSET_TYPES} onChange={(v) => updateField("assetType", v)} />
                <SelectField id="se-concept" label="Store concept" value={form.storeConcept} options={STORE_CONCEPTS} onChange={(v) => updateField("storeConcept", v)} />
                <TextInput id="se-bd" label="BD manager" placeholder="Deal owner" value={form.bdManager} onChange={(v) => updateField("bdManager", v)} />
                <SelectField
                  id="se-new"
                  label="Relocation or new"
                  value={form.relocationOrNew}
                  options={[
                    { value: "New", label: "New" },
                    { value: "Relocation", label: "Relocation" },
                  ]}
                  onChange={(v) => updateField("relocationOrNew", v)}
                />
              </div>
              <div style={{ marginTop: 16 }}>
                <TextInput
                  id="se-address"
                  label="Address"
                  required
                  placeholder="Full street address"
                  value={form.address}
                  onChange={(v) => updateField("address", v)}
                />
              </div>
              <div style={{ ...FIELD_GRID, marginTop: 16 }}>
                <TextInput id="se-city" label="City" required value={form.city} onChange={(v) => updateField("city", v)} />
                <TextInput id="se-state" label="State" required value={form.state} onChange={(v) => updateField("state", v)} />
                <TextInput id="se-pincode" label="Pincode" required value={form.pincode} onChange={(v) => updateField("pincode", v)} />
                <TextInput id="se-carpet" label="Carpet area (sq ft)" type="number" value={form.carpetArea} onChange={(v) => updateField("carpetArea", v)} />
                <TextInput id="se-covers" label="Covers" type="number" value={form.covers} onChange={(v) => updateField("covers", v)} />
              </div>
            </Card>
          </section>

          {/* Stage (edit only) */}
          {isEdit && store && (
            <section id="sec-stage" style={{ scrollMarginTop: 88 }}>
              <Card title="Stage">
                {store.status === "DROPPED" ? (
                  <div style={{ background: "var(--st-drop-soft)", borderRadius: 10, padding: "12px 16px", color: "var(--ink)" }}>
                    <AlertTriangle aria-hidden="true" style={{ width: 16, height: 16, display: "inline", marginRight: 6, verticalAlign: "-3px" }} />
                    Dropped {store.droppedDate ? formatIST(store.droppedDate) : ""} · {store.droppedReason ? `\u201C${store.droppedReason}\u201D` : "No reason recorded."}
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <StageStepper status={store.status} />
                    {store.status === "SAM_APPROVED" && (
                      <Banner tone="info">
                        Signing the agreement creates the department tasks with deadlines from the standards. A target opening date is required first.
                      </Banner>
                    )}
                    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                      {store.status === "SAM_APPROVED" ? (
                        <Button variant="primary" loading={loading} onClick={handleSignAgreement}>
                          Sign agreement and create tasks
                        </Button>
                      ) : NEXT_STATUS[store.status] ? (
                        <Button variant="primary" loading={loading} onClick={handleAdvance}>
                          Advance to {formatStatus(NEXT_STATUS[store.status])}
                        </Button>
                      ) : (
                        <p className="t-sm muted" style={{ margin: 0 }}>
                          After handover the stage moves on its own as tasks finish.
                        </p>
                      )}
                    </div>

                    {showDropForm ? (
                      <div style={{ border: "1px solid var(--late)", background: "var(--late-soft)", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
                        <TextInput id="se-drop-date" label="Dropped on" type="date" value={dropForm.date} onChange={(v) => setDropForm((d) => ({ ...d, date: v }))} />
                        <Field label="Reason" htmlFor="se-drop-reason" required>
                          <Textarea id="se-drop-reason" value={dropForm.reason} onChange={(e) => setDropForm((d) => ({ ...d, reason: e.target.value }))} />
                        </Field>
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                          <Button variant="secondary" onClick={() => setShowDropForm(false)} disabled={loading}>
                            Cancel
                          </Button>
                          <Button variant="danger" loading={loading} onClick={handleMarkDropped}>
                            Confirm drop
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <Button variant="danger-outline" icon={AlertTriangle} onClick={() => setShowDropForm(true)}>
                          Mark as dropped
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </section>
          )}

          {/* BD funnel */}
          <section id="sec-funnel" style={{ scrollMarginTop: 88 }}>
            <Card title="BD funnel dates">
              <p className="t-sm muted" style={{ margin: "-8px 0 16px" }}>Prospecting through to SAM approval.</p>
              <SubGroup label="Prospecting">
                <DateGrid fields={PROSPECTING_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              </SubGroup>
              <SubGroup label="Layout & negotiation">
                <DateGrid fields={LAYOUT_NEGOTIATION_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              </SubGroup>
              <SubGroup label="SAM">
                <DateGrid fields={SAM_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              </SubGroup>
              <SubGroup label="Agreement prep" last>
                <DateGrid fields={AGREEMENT_PREP_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              </SubGroup>
            </Card>
          </section>

          {/* Agreement */}
          <section id="sec-agreement" style={{ scrollMarginTop: 88 }}>
            <Card title="Agreement & registration">
              <DateGrid fields={AGREEMENT_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              <div style={{ marginTop: 16, maxWidth: 320 }}>
                <SelectField
                  id="se-registration"
                  label="Agreement registration"
                  value={form.bdPipeline.agreementRegistration}
                  options={[
                    { value: "Yes", label: "Yes" },
                    { value: "No", label: "No" },
                    { value: "Notarized", label: "Notarized" },
                  ]}
                  onChange={(v) => updateBdField("agreementRegistration", v)}
                />
              </div>
            </Card>
          </section>

          {/* Construction & opening */}
          <section id="sec-construction" style={{ scrollMarginTop: 88 }}>
            <Card title="Construction & opening">
              <DateGrid fields={CONSTRUCTION_FIELDS} values={form.bdPipeline} onChange={updateBdField} />
              <div style={{ ...FIELD_GRID, marginTop: 16 }}>
                <TextInput
                  id="se-target"
                  label="Target opening date"
                  type="date"
                  hint="Needed before signing the agreement"
                  value={form.targetDoo}
                  onChange={(v) => updateField("targetDoo", v)}
                />
                {isEdit && store && (
                  <Field label="Projected opening" htmlFor="se-projected" hint="Worked out from task dates">
                    <Input id="se-projected" readOnly mono value={formatIST(store.actualProjectedDoo)} />
                  </Field>
                )}
              </div>
            </Card>
          </section>

          {/* Docket */}
          <section id="sec-docket" style={{ scrollMarginTop: 88 }}>
            <Card title="NSO docket">
              <p className="t-sm muted" style={{ margin: "-8px 0 14px" }}>Site assessment PDF, visible to all departments.</p>
              {isEdit && store?.nsoDocketUrl && (
                <a href={store.nsoDocketUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm" style={{ marginBottom: 12 }}>
                  <FileText aria-hidden="true" />
                  View current docket
                </a>
              )}
              <label
                htmlFor="site-docket"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  border: "1px dashed var(--line-2)",
                  borderRadius: 10,
                  padding: "16px 18px",
                  background: "var(--surface-2)",
                  cursor: "pointer",
                  color: "var(--ink-2)",
                }}
              >
                <Upload aria-hidden="true" style={{ width: 18, height: 18, flex: "none" }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 600, color: "var(--ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {docketFile ? docketFile.name : "Choose the site assessment PDF"}
                  </span>
                  <span className="t-xs muted">PDF only. All departments can view it.</span>
                </span>
              </label>
              <input
                id="site-docket"
                type="file"
                accept="application/pdf"
                className="sr-only"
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
            </Card>
          </section>

          {/* Remarks */}
          <section id="sec-remarks" style={{ scrollMarginTop: 88 }}>
            <Card title="Rental & remarks">
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <Field label="Rental notes" htmlFor="se-rental">
                  <Textarea id="se-rental" rows={2} placeholder="e.g., MG 2,00,000 + Taxes, 15% escalation every 3 years" value={form.rentalNotes} onChange={(e) => updateField("rentalNotes", e.target.value)} />
                </Field>
                <div style={{ maxWidth: 320 }}>
                  <TextInput id="se-ads" label="SAM ADS (avg. daily sales)" placeholder="e.g., 72,375" value={form.samAds} onChange={(v) => updateField("samAds", v)} />
                </div>
                <Field label="Remark" htmlFor="se-remark">
                  <Textarea id="se-remark" rows={2} value={form.remark} onChange={(e) => updateField("remark", e.target.value)} />
                </Field>
              </div>
            </Card>
          </section>

          {/* Danger zone */}
          {isEdit && isAdmin && store && (
            <section id="sec-danger" style={{ scrollMarginTop: 88 }}>
              <Card title="Danger zone" style={{ borderColor: "var(--late)" }}>
                <p className="t-sm soft" style={{ margin: "-8px 0 14px" }}>
                  Deleting removes this site, its tasks, its snag history and its NSO docket. This can&apos;t be undone.
                </p>
                <Button variant="danger-outline" icon={Trash2} onClick={() => setDeleteOpen(true)} disabled={loading}>
                  Delete this site
                </Button>
              </Card>
            </section>
          )}

          {/* Footer */}
          <Card>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                {error ? (
                  <p role="alert" className="t-sm" style={{ margin: 0, color: "var(--late)", fontWeight: 500 }}>
                    {error}
                  </p>
                ) : saved ? (
                  <p className="t-sm" style={{ margin: 0, color: "var(--ok)", display: "flex", alignItems: "center", gap: 6 }}>
                    <CircleCheck aria-hidden="true" style={{ width: 16, height: 16 }} />
                    Changes saved.
                  </p>
                ) : (
                  <p className="t-sm muted" style={{ margin: 0 }}>Fields marked * are required.</p>
                )}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Button as="link" to={backTo} variant="secondary">
                  Cancel
                </Button>
                <Button variant="primary" loading={loading} onClick={handleSubmit}>
                  {isEdit ? "Save changes" : "Create site"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {isEdit && store && (
        <ConfirmDialog
          open={deleteOpen}
          title={`Delete ${store.name}?`}
          body={`Permanently delete ${store.name} (${store.storeId})? This removes all its tasks, snag history and the NSO docket. This cannot be undone.`}
          confirmLabel="Delete site"
          tone="danger"
          requireText={store.storeId}
          busy={loading}
          onConfirm={handleDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}

// ─── Local helpers ──────────────────────────────────────────────────
function TextInput({
  id,
  label,
  value,
  onChange,
  required,
  placeholder,
  type = "text",
  mono,
  uppercase,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  uppercase?: boolean;
  hint?: string;
}) {
  return (
    <Field label={label} htmlFor={id} required={required} hint={hint}>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        mono={mono}
        style={uppercase ? { textTransform: "uppercase" } : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

function SelectField({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: (string | { value: string; label: string })[];
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          );
        })}
      </Select>
    </Field>
  );
}

function SubGroup({ label, last, children }: { label: string; last?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ paddingBottom: last ? 0 : 18, marginBottom: last ? 0 : 18, borderBottom: last ? "none" : "1px solid var(--line)" }}>
      <p className="t-over" style={{ margin: "0 0 10px" }}>{label}</p>
      {children}
    </div>
  );
}

function DateGrid({
  fields,
  values,
  onChange,
}: {
  fields: [string, string][];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 16 }}>
      {fields.map(([key, label]) => (
        <TextInput key={key} id={`se-${key}`} label={label} type="date" value={values[key] || ""} onChange={(v) => onChange(key, v)} />
      ))}
    </div>
  );
}
