import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { formatStatus, getStatusBadgeClass } from "../lib/utils";
import { KeyRound, Edit2, Shield, UserPlus, Save, Loader2, UserCheck, AlertTriangle, Trash2 } from "lucide-react";

type TabType = "STORES" | "USERS" | "MATRIX" | "STANDARDS";

export default function Editing() {
  const { token, user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>("STORES");

  // Check Admin permission for users and permissions matrix
  const isAdmin = user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";
  const isBDOrAdmin = user?.department === "Admin" || user?.department === "BD" || user?.role === "SuperAdmin" || user?.role === "Admin";

  if (!isBDOrAdmin) {
    return (
      <div className="glass-card-static p-8 text-center max-w-lg mx-auto mt-12">
        <h2 className="text-xl font-bold text-red-400 mb-2">Access Denied</h2>
        <p className="text-sm text-gray-500">
          Only Administrators, department leads, and Business Development (BD) officers can access the Editing Control Center.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="mb-8 animate-in flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white mb-1"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Editing Control Center
          </h1>
          <p className="text-sm text-gray-500">
            Manage store registries, employee system roles, and authorization matrices.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex bg-white/5 border border-white/5 p-1 rounded-xl shrink-0 self-start md:self-auto">
          <button
            onClick={() => setActiveTab("STORES")}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === "STORES"
                ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
          >
            Store Registry
          </button>
          <button
            onClick={() => {
              if (!isAdmin) return;
              setActiveTab("USERS");
            }}
            disabled={!isAdmin}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              !isAdmin
                ? "opacity-30 cursor-not-allowed"
                : activeTab === "USERS"
                ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
            title={!isAdmin ? "Requires Admin Role" : ""}
          >
            User Profiles
          </button>
          <button
            onClick={() => {
              if (!isAdmin) return;
              setActiveTab("MATRIX");
            }}
            disabled={!isAdmin}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              !isAdmin
                ? "opacity-30 cursor-not-allowed"
                : activeTab === "MATRIX"
                ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
            title={!isAdmin ? "Requires Admin Role" : ""}
          >
            Permission Matrix
          </button>
          <button
            onClick={() => {
              if (!isAdmin) return;
              setActiveTab("STANDARDS");
            }}
            disabled={!isAdmin}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
              !isAdmin
                ? "opacity-30 cursor-not-allowed"
                : activeTab === "STANDARDS"
                ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md"
                : "text-gray-400 hover:text-white"
            }`}
            title={!isAdmin ? "Requires Admin Role" : ""}
          >
            Task Standards
          </button>
        </div>
      </div>

      {/* Tab Contents */}
      <div className="animate-in animate-in-delay-1">
        {activeTab === "STORES" && <StoresTab token={token!} />}
        {activeTab === "USERS" && isAdmin && <UsersTab token={token!} />}
        {activeTab === "MATRIX" && isAdmin && <MatrixTab token={token!} />}
        {activeTab === "STANDARDS" && isAdmin && <StandardsTab token={token!} />}
      </div>
    </div>
  );
}

// ─── 1. Stores Tab Component ─────────────────────────────────────
// Thin browse-only registry — full editing happens on the single-page
// Site Editor (src/pages/SiteEditor.tsx), reachable via "Edit" below.
function StoresTab({ token }: { token: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const stores = useQuery(api.stores.listStores, { token });
  const deleteStore = useMutation(api.stores.deleteStore);

  const isAdmin = user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  if (stores === undefined) {
    return <div className="text-sm text-gray-500 text-center py-12">Loading registry...</div>;
  }

  const filtered = stores.filter((s) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return s.storeId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q);
  });

  const handleDelete = async (store: any) => {
    if (
      !window.confirm(
        `Permanently delete "${store.name}" (${store.storeId})? This removes all its tasks, snag history, and the NSO docket. This cannot be undone.`
      )
    ) {
      return;
    }
    setLoading(true);
    setMsg("");
    try {
      await deleteStore({ token, storeId: store._id });
      setMsg("Store deleted successfully.");
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to delete store"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card-static p-4">
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap px-2">
        <h3 className="text-sm font-bold text-white">
          Store Registry · {filtered.length} of {stores.length}
        </h3>
        <div className="flex items-center gap-3">
          <input
            className="input-field py-1.5 px-3 text-xs w-56"
            placeholder="Search by ID or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn-primary py-1.5 px-3 text-xs" onClick={() => navigate("/dashboard/stores/new")}>
            New Site
          </button>
        </div>
      </div>

      {msg && (
        <p className={`text-xs font-semibold px-2 mb-3 ${msg.startsWith("Error") ? "text-red-400" : "text-emerald-400"}`}>
          {msg}
        </p>
      )}

      <div className="max-h-[600px] overflow-y-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s._id}>
                <td>
                  <span className="font-mono text-indigo-400 text-xs">{s.storeId}</span>
                </td>
                <td className="text-white font-medium">{s.name}</td>
                <td>
                  <span className={getStatusBadgeClass(s.status)}>{formatStatus(s.status)}</span>
                </td>
                <td>
                  <div className="flex items-center gap-3.5">
                    <button
                      onClick={() => navigate(`/dashboard/stores/${s._id}/edit`)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                      <Edit2 className="w-3.5 h-3.5" /> Edit
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => handleDelete(s)}
                        disabled={loading}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-sm text-gray-600">No stores match your search.</div>
        )}
      </div>
    </div>
  );
}

// ─── 2. Users Tab Component ──────────────────────────────────────
function UsersTab({ token }: { token: string }) {
  const employees = useQuery(api.employees.listAll, { token });
  const updateRole = useMutation(api.employees.updateRole);
  const createEmployee = useMutation(api.employees.createEmployee);
  const createInvite = useMutation(api.invites.createInvite);
  const { user: me } = useAuth();
  // Shown once: the personal invite link for a newly invited or reset user.
  const [invite, setInvite] = useState<{ name: string; employeeId: string; email: string; link: string; expiresAt: number } | null>(null);
  const [copied, setCopied] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    name: "",
    email: "",
    phone: "",
    department: "BD",
    role: "Viewer",
    designation: "",
    isActive: true,
  });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  if (employees === undefined) {
    return <div className="text-sm text-gray-500 text-center py-12">Loading profiles...</div>;
  }

  const selectUser = (emp: any) => {
    setIsNew(false);
    setSelectedId(emp._id);
    setForm({
      employeeId: emp.employeeId,
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      department: emp.department,
      role: emp.role || "Viewer",
      designation: emp.designation || "",
      isActive: emp.isActive,
    });
    setMsg("");
    setInvite(null);
  };

  const issueInvite = async (targetId: string, label: { name: string; employeeId: string; email: string }) => {
    const res = await createInvite({ token, targetEmployeeId: targetId as Doc<"employees">["_id"] });
    const link = `${window.location.origin}${import.meta.env.BASE_URL}#/activate?token=${res.inviteToken}`;
    setCopied(false);
    setInvite({ ...label, link, expiresAt: res.expiresAt });
  };

  const handleIssue = async () => {
    if (!selectedId) return;
    if (!window.confirm("Send a new invite link? Their current password stops working and they are signed out everywhere until they use the new link.")) return;
    setLoading(true);
    setMsg("");
    try {
      await issueInvite(selectedId, { name: form.name, employeeId: form.employeeId, email: form.email });
    } catch (err: unknown) {
      setMsg(`Error: ${err instanceof Error ? err.message : "Operation failed"}`);
    } finally {
      setLoading(false);
    }
  };

  const initNewUser = () => {
    setIsNew(true);
    setSelectedId(null);
    setForm({
      employeeId: `EMP${Math.floor(100 + Math.random() * 900)}`,
      name: "",
      email: "",
      phone: "+91",
      department: "BD",
      role: "Viewer",
      designation: "",
      isActive: true,
    });
    setMsg("");
    setInvite(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg("");
    try {
      if (isNew) {
        const newId = await createEmployee({
          token,
          employeeId: form.employeeId,
          name: form.name,
          email: form.email,
          phone: form.phone,
          department: form.department as Doc<"employees">["department"],
          role: form.role as any,
          designation: form.designation,
        });
        await issueInvite(newId, { name: form.name, employeeId: form.employeeId.trim(), email: form.email.trim().toLowerCase() });
        setMsg("Employee created. Send them the invite link below.");
        setIsNew(false);
        setSelectedId(newId);
      } else {
        await updateRole({
          token,
          targetEmployeeId: selectedId as any,
          name: form.name,
          email: form.email,
          phone: form.phone,
          department: form.department as Doc<"employees">["department"],
          role: form.role as any,
          designation: form.designation,
          isActive: form.isActive,
        });
        setMsg("User profile updated successfully.");
      }
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Operation failed"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Users Directory */}
      <div className="lg:col-span-2 glass-card-static p-4 max-h-[600px] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 px-2">
          <h3 className="text-sm font-bold text-white">Employee Roster</h3>
          <button onClick={initNewUser} className="btn-primary py-1 px-3 text-xs flex items-center gap-1">
            <UserPlus className="w-3.5 h-3.5" /> Add User
          </button>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Dept / Designation</th>
              <th>System Role</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp._id} className={selectedId === emp._id ? "bg-white/5" : ""}>
                <td>
                  <span className="font-mono text-gray-500 text-xs">{emp.employeeId}</span>
                </td>
                <td>
                  <span className={`font-semibold block ${emp.isActive ? "text-white" : "text-gray-600 line-through"}`}>
                    {emp.name}
                  </span>
                  <span className="text-[10px] text-gray-500 block">{emp.email}</span>
                </td>
                <td>
                  <span className="text-gray-300 font-medium">{emp.department}</span>
                  <span className="text-[10px] text-gray-500 block">{emp.designation || "No Designation"}</span>
                </td>
                <td>
                  <span className="text-xs text-indigo-400 font-semibold">{emp.role || "Viewer"}</span>
                </td>
                <td>
                  <button
                    onClick={() => selectUser(emp)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Manage
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Editor Panel */}
      <div className="glass-card p-6">
        {selectedId || isNew ? (
          <form onSubmit={handleSave} className="space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-white/5 pb-3">
              {isNew ? "New Profile Onboarding" : "Manage Profile Settings"}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Employee ID</label>
                <input
                  className="input-field font-mono"
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  disabled={!isNew}
                  required
                />
              </div>
              <div>
                <label className="input-label">Full Name</label>
                <input
                  className="input-field"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <label className="input-label">Email Address</label>
              <input
                type="email"
                className="input-field"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="input-label">Phone Number</label>
              <input
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Department</label>
                <select
                  className="input-field"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                >
                  <option value="Admin">Admin</option>
                  <option value="BD">Business Dev</option>
                  <option value="Legal">Legal</option>
                  <option value="Finance">Finance</option>
                  <option value="Projects">Projects</option>
                  <option value="SupplyChain">Supply Chain</option>
                  <option value="HR">Human Resources</option>
                  <option value="Training">Training</option>
                  <option value="NSO_Ops">NSO Operations</option>
                </select>
              </div>
              <div>
                <label className="input-label">Designation</label>
                <input
                  className="input-field"
                  placeholder="e.g. Sourcing Manager"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">System Role</label>
                <select
                  className="input-field"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="SuperAdmin">Super Admin</option>
                  <option value="Admin">Admin</option>
                  <option value="Creator">Creator</option>
                  <option value="Editor">Editor</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
              {!isNew && (
                <div>
                  <label className="input-label">Profile Status</label>
                  <select
                    className="input-field"
                    value={form.isActive ? "ACTIVE" : "INACTIVE"}
                    onChange={(e) => setForm({ ...form, isActive: e.target.value === "ACTIVE" })}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Deactivated</option>
                  </select>
                </div>
              )}
            </div>

            {invite && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                <p className="text-xs font-bold text-amber-300">Invite link for {invite.name} (shown once)</p>
                <p className="font-mono text-xs text-white select-all break-all">{invite.link}</p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="btn-ghost text-xs"
                    onClick={async () => {
                      await navigator.clipboard.writeText(invite.link);
                      setCopied(true);
                    }}
                  >
                    {copied ? "Copied" : "Copy link"}
                  </button>
                  <button type="button" className="text-xs text-indigo-400" onClick={() => setInvite(null)}>
                    I've sent it, hide
                  </button>
                </div>
                <p className="text-[11px] text-gray-400">
                  Send it only to {invite.name}. They open it, enter Employee ID{" "}
                  <span className="font-mono">{invite.employeeId}</span> and email{" "}
                  <span className="font-mono">{invite.email}</span>, and choose a password. It works once and expires on{" "}
                  {new Date(invite.expiresAt).toLocaleDateString()}. It can't be shown again; send a new one if lost.
                </p>
              </div>
            )}

            {!isNew && selectedId && selectedId !== me?._id && (
              <div className="flex items-center justify-between rounded-lg border border-white/5 p-3">
                <div className="text-xs">
                  <p className="text-gray-300 font-semibold">Access</p>
                  <p className="text-gray-500">
                    {(() => {
                      const e = employees.find((x) => x._id === selectedId);
                      if (e?.access === "active") return "Active: has a password";
                      if (e?.access === "invited") return "Invited: waiting for them to use the link";
                      if (e?.access === "invite_expired") return "Invite expired: send a new one";
                      return "Not invited: can't sign in";
                    })()}
                  </p>
                </div>
                <button type="button" onClick={handleIssue} disabled={loading} className="btn-ghost text-xs flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5" />
                  {employees.find((x) => x._id === selectedId)?.access === "active" ? "Reset access" : "Send invite"}
                </button>
              </div>
            )}

            {msg && (
              <p className={`text-xs font-semibold ${msg.startsWith("Error") ? "text-red-400" : "text-emerald-400"}`}>
                {msg}
              </p>
            )}

            <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2" disabled={loading}>
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isNew ? (
                <UserCheck className="w-4 h-4" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {isNew ? "Create Employee" : "Save Changes"}
            </button>
          </form>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center text-gray-600">
            <Shield className="w-8 h-8 mb-2 text-gray-700" />
            <p className="text-xs font-semibold">Select an employee from the roster to manage profiles and permissions.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── 3. Permission Matrix Tab Component ──────────────────────────
function MatrixTab({ token }: { token: string }) {
  const permissions = useQuery(api.employees.getPermissions, { token });
  const updatePermission = useMutation(api.employees.updatePermission);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const [newDesignation, setNewDesignation] = useState("");

  if (permissions === undefined) {
    return <div className="text-sm text-gray-500 text-center py-12">Loading matrix...</div>;
  }

  const handleToggle = async (designation: string, key: string, currentVal: boolean) => {
    setLoading(true);
    setMsg("");
    const record = permissions.find((p) => p.designationOrRole === designation) || {
      canCreateStore: false,
      canLockSam: false,
      canUpdateTasks: false,
      canToggleComplete: false,
      canEditSettings: false,
    };

    const patchData: any = {
      token,
      designationOrRole: designation,
      canCreateStore: record.canCreateStore,
      canLockSam: record.canLockSam,
      canUpdateTasks: record.canUpdateTasks,
      canToggleComplete: record.canToggleComplete,
      canEditSettings: record.canEditSettings,
    };

    patchData[key] = !currentVal;

    try {
      await updatePermission(patchData);
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to update permission"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDesignation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesignation.trim()) return;
    setLoading(true);
    setMsg("");
    try {
      await updatePermission({
        token,
        designationOrRole: newDesignation.trim(),
        canCreateStore: false,
        canLockSam: false,
        canUpdateTasks: false,
        canToggleComplete: false,
        canEditSettings: false,
      });
      setNewDesignation("");
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to add designation"}`);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { label: "Create Store", key: "canCreateStore" },
    { label: "Lock SAM", key: "canLockSam" },
    { label: "Update Tasks", key: "canUpdateTasks" },
    { label: "Toggle Completion", key: "canToggleComplete" },
    { label: "Edit Settings", key: "canEditSettings" },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-card-static p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h3 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
              Designation Role Grid
            </h3>
            <p className="text-xs text-gray-500">
              Configure system features authorization overrides map per retail designation or workspace role.
            </p>
          </div>

          <form onSubmit={handleAddDesignation} className="flex gap-2 w-full md:w-auto">
            <input
              id="new-designation-input"
              className="input-field py-2 px-3 text-xs w-full md:w-56"
              placeholder="Add designation, e.g. Projects Lead"
              value={newDesignation}
              onChange={(e) => setNewDesignation(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary py-2 px-4 text-xs whitespace-nowrap" disabled={loading}>
              Add Mapping
            </button>
          </form>
        </div>

        {/* Matrix Grid */}
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Designation / System Role</th>
                {columns.map((col) => (
                  <th key={col.key} className="text-center">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-gray-600">
                    No custom designations mapped. Add a designation above to start configuring overrides.
                  </td>
                </tr>
              ) : (
                permissions.map((perm) => (
                  <tr key={perm._id}>
                    <td>
                      <span className="text-white font-semibold">{perm.designationOrRole}</span>
                    </td>
                    {columns.map((col) => {
                      const val = (perm as any)[col.key] || false;
                      return (
                        <td key={col.key} className="text-center">
                          <input
                            type="checkbox"
                            className="w-4 h-4 rounded accent-indigo-500 border-white/10 bg-black cursor-pointer"
                            checked={val}
                            onChange={() => handleToggle(perm.designationOrRole, col.key, val)}
                            disabled={loading}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {msg && <p className="text-xs font-semibold text-red-400 mt-4">{msg}</p>}

        <div className="mt-6 border-t border-white/5 pt-4 flex gap-2 items-start text-[11px] text-gray-500">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-500" />
          <p>
            Note: Designation mappings override default department level filters. The default System Role (SuperAdmin/Admin) bypasses all permission constraints dynamically.
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── 4. Standards Tab Component ──────────────────────────────────
function StandardsTab({ token }: { token: string }) {
  const { user } = useAuth();
  const standards = useQuery(api.employees.listStandards, { token });
  const updateStandard = useMutation(api.employees.updateStandard);
  const createStandard = useMutation(api.employees.createStandard);
  const deleteStandard = useMutation(api.employees.deleteStandard);

  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Edit form state
  const [editDept, setEditDept] = useState("");
  const [editTaskName, setEditTaskName] = useState("");
  const [editOffset, setEditOffset] = useState<number>(0);
  const [editDescription, setEditDescription] = useState("");

  // New standard form state
  const [newDept, setNewDept] = useState("Projects");
  const [newTaskName, setNewTaskName] = useState("");
  const [newOffset, setNewOffset] = useState<number>(15);
  const [newDescription, setNewDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  if (standards === undefined) {
    return <div className="text-sm text-gray-500 text-center py-12">Loading task standards...</div>;
  }

  const isSuper = user?.role === "SuperAdmin" || user?.department === "Admin";

  const handleSave = async (id: string, currentDept: string, currentTask: string, currentOffset: number) => {
    if (editDept === currentDept && editTaskName === currentTask && editOffset === currentOffset) {
      setEditingId(null);
      return;
    }
    setLoading(true);
    setMsg("");
    try {
      await updateStandard({
        token,
        standardId: id as any,
        department: editDept,
        taskName: editTaskName,
        offsetDays: editOffset,
        description: editDescription,
      });
      setEditingId(null);
      setMsg("Standard updated successfully.");
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to update standard"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this standard template?")) return;
    setLoading(true);
    setMsg("");
    try {
      await deleteStandard({
        token,
        standardId: id as any,
      });
      setMsg("Standard deleted successfully.");
      if (editingId === id) setEditingId(null);
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to delete standard"}`);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskName.trim()) return;
    setLoading(true);
    setMsg("");
    try {
      await createStandard({
        token,
        department: newDept,
        taskName: newTaskName.trim(),
        offsetDays: newOffset,
        description: newDescription.trim(),
      });
      setNewTaskName("");
      setNewOffset(15);
      setNewDescription("");
      setMsg("Standard added successfully.");
    } catch (err: any) {
      setMsg(`Error: ${err?.message || "Failed to create standard"}`);
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (std: any) => {
    setEditingId(std._id);
    setEditDept(std.department);
    setEditTaskName(std.taskName);
    setEditOffset(std.offsetDays);
    setEditDescription(std.description || "");
    setMsg("");
  };

  const departments = ["BD", "Legal", "Finance", "Projects", "SupplyChain", "HR", "Training", "NSO_Ops"];

  return (
    <div className="space-y-6">
      {/* Add Standard Form */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-bold text-white mb-4" style={{ fontFamily: "var(--font-display)" }}>
          Add New Milestone Standard
        </h3>
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="input-label">Statutory Task Name</label>
              <input
                id="new-std-name"
                className="input-field py-2"
                placeholder="e.g., HVAC Installation"
                value={newTaskName}
                onChange={(e) => setNewTaskName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="input-label">Department</label>
              <select
                id="new-std-dept"
                className="input-field py-2"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
              >
                {departments.map((dept) => {
                  const isAllowed = isSuper || (user?.role === "Admin" && user?.department === dept);
                  if (!isAllowed) return null;
                  return (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="input-label">Baseline Offset (Days)</label>
              <input
                id="new-std-offset"
                type="number"
                className="input-field py-2 font-mono"
                value={newOffset}
                onChange={(e) => setNewOffset(parseInt(e.target.value) || 0)}
                min={1}
                required
              />
            </div>
          </div>
          <div>
            <label className="input-label">Description / Notes <span className="text-gray-600 font-normal">(optional)</span></label>
            <textarea
              id="new-std-description"
              className="input-field py-2 resize-none"
              rows={3}
              placeholder="e.g., Covers all civil excavation, concrete work and structural framing. Contractor must submit progress photos weekly."
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary py-2.5 px-6" disabled={loading}>
            Add Standard
          </button>
        </form>
      </div>

      {/* Standards List */}
      <div className="glass-card-static p-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "var(--font-display)" }}>
            Statutory Benchmarks Registry
          </h3>
          <p className="text-xs text-gray-500">
            Current list of milestone standards auto-generated on SAM lock date. Admins may add descriptions to guide department teams.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Statutory Task Name</th>
                <th>Standard Offset</th>
                <th>Description / Notes</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {standards.map((std) => {
                const isAllowedToEdit = isSuper || (user?.role === "Admin" && user?.department === std.department);
                const isEditing = editingId === std._id;

                return (
                  <tr key={std._id} className={isEditing ? "bg-white/5" : ""}>
                    <td>
                      {isEditing ? (
                        <select
                          className="input-field py-1 px-2 text-xs"
                          value={editDept}
                          onChange={(e) => setEditDept(e.target.value)}
                          disabled={loading || !isSuper} // Only SuperAdmin can change standard department
                        >
                          {departments.map((dept) => (
                            <option key={dept} value={dept}>
                              {dept}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-indigo-400 font-semibold">{std.department}</span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          className="input-field py-1 px-2 text-xs"
                          value={editTaskName}
                          onChange={(e) => setEditTaskName(e.target.value)}
                          disabled={loading}
                          required
                        />
                      ) : (
                        <span className="text-white font-medium">{std.taskName}</span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <input
                          type="number"
                          className="input-field py-1 px-2 text-xs w-24 font-mono"
                          value={editOffset}
                          onChange={(e) => setEditOffset(parseInt(e.target.value) || 0)}
                          disabled={loading}
                          min={1}
                          max={180}
                        />
                      ) : (
                        <span className="font-mono text-gray-300">{std.offsetDays} Days</span>
                      )}
                    </td>
                    <td>
                      {isEditing ? (
                        <textarea
                          className="input-field py-1 px-2 text-xs resize-none w-full"
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          disabled={loading}
                          placeholder="Add milestone notes or instructions…"
                        />
                      ) : (
                        <span className="text-gray-500 text-xs italic line-clamp-2">
                          {std.description || <span className="text-gray-700">—</span>}
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      {isAllowedToEdit ? (
                        isEditing ? (
                          <div className="flex gap-3.5 justify-end items-center">
                            <button
                              type="button"
                              onClick={() => handleSave(std._id, std.department, std.taskName, std.offsetDays)}
                              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
                              disabled={loading}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(std._id)}
                              className="text-xs text-red-400 hover:text-red-300 font-semibold"
                              disabled={loading}
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="text-xs text-gray-500 hover:text-gray-400"
                              disabled={loading}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(std)}
                            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 ml-auto"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit Template
                          </button>
                        )
                      ) : (
                        <span className="text-xs text-gray-600 italic">View Only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {msg && (
          <p className={`text-xs font-semibold mt-4 ${msg.startsWith("Error") ? "text-red-400" : "text-emerald-400"}`}>
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}


