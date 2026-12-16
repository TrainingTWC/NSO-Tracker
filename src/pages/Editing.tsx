import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { CircleCheck, KeyRound, Pencil, Plus, Trash2, Link2, Copy } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Doc, Id } from "../../convex/_generated/dataModel";
import { useAuth } from "../lib/auth-context";
import { formatDepartment, formatStatus, getStatusChipClass } from "../lib/utils";
import { NoAccess } from "../components/ui/NoAccess";
import { PageHeader } from "../components/ui/PageHeader";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Tabs } from "../components/ui/Tabs";
import { Field } from "../components/ui/Field";
import { Input, Select, Textarea } from "../components/ui/Input";
import { Banner } from "../components/ui/Banner";
import { Avatar } from "../components/ui/Avatar";
import { Drawer } from "../components/ui/Drawer";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { EmptyState } from "../components/ui/EmptyState";
import { FilterChip } from "../components/ui/FilterChip";
import { Tag } from "../components/ui/Tag";
import { useToast } from "../components/ui/useToast";

type Dept = Doc<"employees">["department"];
type Role = NonNullable<Doc<"employees">["role"]>;
type TabKey = "users" | "matrix" | "standards" | "stores";
type Employee = Doc<"employees"> & {
  access?: "active" | "invited" | "invite_expired" | "not_invited";
  inviteExpiresAt?: number;
};

const DEPARTMENTS: Dept[] = ["Admin", "BD", "Legal", "Finance", "Projects", "SupplyChain", "HR", "Training", "NSO_Ops"];
const ROLES: { value: Role; label: string }[] = [
  { value: "SuperAdmin", label: "Super Admin" },
  { value: "Admin", label: "Admin" },
  { value: "Creator", label: "Creator" },
  { value: "Editor", label: "Editor" },
  { value: "Viewer", label: "Viewer" },
];
const PERMISSION_COLUMNS = [
  { label: "Create store", key: "canCreateStore" },
  { label: "Lock SAM", key: "canLockSam" },
  { label: "Update tasks", key: "canUpdateTasks" },
  { label: "Mark complete", key: "canToggleComplete" },
  { label: "Edit settings", key: "canEditSettings" },
] as const;

function errorText(err: unknown, fallback: string): string {
  const e = err as { data?: unknown; message?: string };
  return String(e?.data || e?.message || fallback);
}

function inviteLink(inviteToken: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}#/activate?token=${inviteToken}`;
}

function accessLabel(emp: Employee): { label: string; tone: "ok" | "risk" | "late" | "neutral"; key: string } {
  if (!emp.isActive) return { label: "Deactivated", tone: "neutral", key: "deactivated" };
  switch (emp.access) {
    case "active":
      return { label: "Active", tone: "ok", key: "active" };
    case "invited":
      return { label: "Invited", tone: "risk", key: "invited" };
    case "invite_expired":
      return { label: "Invite expired", tone: "late", key: "invite_expired" };
    default:
      return { label: "Not invited", tone: "neutral", key: "not_invited" };
  }
}

export default function Editing() {
  const { token, user } = useAuth();
  const isAdmin = user?.department === "Admin" || user?.role === "SuperAdmin" || user?.role === "Admin";
  const isBDOrAdmin =
    user?.department === "Admin" || user?.department === "BD" || user?.role === "SuperAdmin" || user?.role === "Admin";
  const [tab, setTab] = useState<TabKey | null>(null);

  if (!isBDOrAdmin) {
    return <NoAccess body="Admin is for Super Admins, Admins and Business Development." />;
  }

  const tabs: { key: TabKey; label: string; hidden?: boolean }[] = [
    { key: "users", label: "Users", hidden: !isAdmin },
    { key: "matrix", label: "Permissions", hidden: !isAdmin },
    { key: "standards", label: "Task standards", hidden: !isAdmin },
    { key: "stores", label: "Store registry" },
  ];
  const firstVisible = tabs.find((t) => !t.hidden)?.key ?? "stores";
  const active = tab && tabs.some((t) => t.key === tab && !t.hidden) ? tab : firstVisible;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <PageHeader title="Admin" subtitle="Invite people, set what they can do, and keep task standards current." />

      <Tabs tabs={tabs} value={active} onChange={(k) => setTab(k as TabKey)} label="Admin sections" />

      {active === "users" && isAdmin && <UsersTab token={token!} />}
      {active === "matrix" && isAdmin && <MatrixTab token={token!} />}
      {active === "standards" && isAdmin && <StandardsTab token={token!} />}
      {active === "stores" && <StoresTab token={token!} isAdmin={isAdmin} />}

      <p className="t-xs muted" style={{ margin: 0 }}>
        Only Super Admins see this page. Phone numbers are visible to admins only. Nobody can change their own role, department or active status.
      </p>
    </div>
  );
}

// ─── Shown once: an invite link ───────────────────────────────────
function InviteShownOnce({
  name,
  link,
  expiresAt,
  employeeId,
  email,
  onDone,
}: {
  name: string;
  link: string;
  expiresAt?: number;
  employeeId: string;
  email: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Banner tone="ok" title={`${name} is added.`}>
        Send them this invite link privately.
      </Banner>
      <div style={{ border: "1.5px solid var(--ink)", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="t-over" style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span>Invite link · shown once</span>
          {expiresAt && <Tag tone="risk">Expires {new Date(expiresAt).toLocaleDateString("en-IN")}</Tag>}
        </div>
        <div className="mono" style={{ background: "var(--sunken)", borderRadius: 8, padding: "10px 12px", fontSize: 12, wordBreak: "break-all", userSelect: "all" }}>
          {link}
        </div>
        <Button variant="primary" icon={copied ? CircleCheck : Copy} onClick={copy} block>
          {copied ? "Copied" : "Copy"}
        </Button>
        <ul className="t-sm soft" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
          <li>They open the link, enter their Employee ID and email, and create a password.</li>
          <li>The link works once. Use Send invite again if it&apos;s lost.</li>
        </ul>
        <p className="t-xs muted" style={{ margin: 0 }}>
          Employee ID <span className="mono">{employeeId}</span> · email <span className="mono">{email}</span>
        </p>
      </div>
      <Button variant="secondary" onClick={onDone} block>
        Done, I&apos;ve sent it
      </Button>
    </div>
  );
}

// ─── Users ─────────────────────────────────────────────────────────
function UsersTab({ token }: { token: string }) {
  const employees = useQuery(api.employees.listAll, { token }) as Employee[] | undefined;
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [drawer, setDrawer] = useState<{ mode: "add" } | { mode: "manage"; id: string } | null>(null);

  if (employees === undefined) {
    return (
      <Card>
        <div aria-busy="true" role="status" className="skel" style={{ height: 160 }} />
      </Card>
    );
  }

  const counts = {
    all: employees.length,
    active: employees.filter((e) => e.isActive && e.access === "active").length,
    invited: employees.filter((e) => e.isActive && e.access === "invited").length,
    invite_expired: employees.filter((e) => e.isActive && e.access === "invite_expired").length,
    not_invited: employees.filter((e) => e.isActive && (!e.access || e.access === "not_invited")).length,
    deactivated: employees.filter((e) => !e.isActive).length,
  };

  const q = search.trim().toLowerCase();
  const visible = employees.filter((e) => {
    if (q && !(e.name.toLowerCase().includes(q) || e.employeeId.toLowerCase().includes(q) || e.email.toLowerCase().includes(q))) {
      return false;
    }
    return filter === "all" || filter === accessLabel(e).key;
  });

  const managed = drawer?.mode === "manage" ? employees.find((e) => e._id === drawer.id) : undefined;

  const filterOptions: { key: string; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "active", label: "Active", count: counts.active },
    { key: "invited", label: "Invited", count: counts.invited },
    { key: "invite_expired", label: "Invite expired", count: counts.invite_expired },
    { key: "not_invited", label: "Not invited", count: counts.not_invited },
    { key: "deactivated", label: "Deactivated", count: counts.deactivated },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card
        title="People"
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setDrawer({ mode: "add" })}>
            Add user
          </Button>
        }
        padded={false}
      >
        <div style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: 12, borderBottom: "1px solid var(--line)" }}>
          <div style={{ maxWidth: 420 }}>
            <Input
              type="search"
              aria-label="Search people"
              placeholder="Search by name, ID or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div role="group" aria-label="Filter by access" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {filterOptions.map((f) => (
              <FilterChip key={f.key} selected={filter === f.key} count={f.count} onClick={() => setFilter(f.key)}>
                {f.label}
              </FilterChip>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={Link2} title="No people match these filters" body="Try another search or access filter." />
        ) : (
          <div className="tbl-box">
            <table className="tbl" style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Employee ID</th>
                  <th scope="col">Department</th>
                  <th scope="col">Role</th>
                  <th scope="col">Access</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((emp) => {
                  const access = accessLabel(emp);
                  const isMe = emp._id === me?._id;
                  return (
                    <tr key={emp._id}>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <Avatar name={emp.name} />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <span style={{ fontWeight: 600, color: "var(--ink)", textDecoration: emp.isActive ? "none" : "line-through" }}>
                                {emp.name}
                              </span>
                              {isMe && <span className="pill" style={{ height: 20, fontSize: 11 }}>You</span>}
                            </div>
                            <div className="t-xs muted">{emp.email}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="id">{emp.employeeId}</span></td>
                      <td>
                        <div>{formatDepartment(emp.department)}</div>
                        <div className="t-xs muted">{emp.designation || "No designation"}</div>
                      </td>
                      <td>{emp.role || "Viewer"}</td>
                      <td>
                        <Tag tone={access.tone}>{access.label}</Tag>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <Button variant="secondary" size="sm" onClick={() => setDrawer({ mode: "manage", id: emp._id })}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {drawer?.mode === "add" && <EmployeeDrawer token={token} mode="add" onClose={() => setDrawer(null)} />}
      {drawer?.mode === "manage" && managed && (
        <EmployeeDrawer key={managed._id} token={token} mode="manage" employee={managed} onClose={() => setDrawer(null)} />
      )}
    </div>
  );
}

function EmployeeDrawer({
  token,
  mode,
  employee,
  onClose,
}: {
  token: string;
  mode: "add" | "manage";
  employee?: Employee;
  onClose: () => void;
}) {
  const { user: me } = useAuth();
  const toast = useToast();
  const createEmployee = useMutation(api.employees.createEmployee);
  const updateRole = useMutation(api.employees.updateRole);
  const createInvite = useMutation(api.invites.createInvite);

  const isSelf = mode === "manage" && employee?._id === me?._id;
  const [form, setForm] = useState(() =>
    mode === "manage" && employee
      ? {
          employeeId: employee.employeeId,
          name: employee.name,
          email: employee.email,
          phone: employee.phone,
          department: employee.department as string,
          role: (employee.role || "Viewer") as string,
          designation: employee.designation || "",
          isActive: employee.isActive,
        }
      : {
          employeeId: `EMP${Math.floor(100 + Math.random() * 900)}`,
          name: "",
          email: "",
          phone: "+91",
          department: "BD" as string,
          role: "Viewer" as string,
          designation: "",
          isActive: true,
        },
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState<{ name: string; link: string; expiresAt: number; employeeId: string; email: string } | null>(null);
  const [confirmIssue, setConfirmIssue] = useState(false);

  const issue = async (targetId: Id<"employees">, who: { name: string; employeeId: string; email: string }) => {
    const res = await createInvite({ token, targetEmployeeId: targetId });
    setInvite({ ...who, link: inviteLink(res.inviteToken), expiresAt: res.expiresAt });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "add") {
        const email = form.email.trim().toLowerCase();
        const employeeId = form.employeeId.trim();
        const newId = await createEmployee({
          token,
          employeeId,
          name: form.name.trim(),
          email,
          phone: form.phone,
          department: form.department as Dept,
          role: form.role as Role,
          designation: form.designation,
        });
        await issue(newId, { name: form.name.trim(), employeeId, email });
        toast({ tone: "ok", text: `${form.name.trim()} added.` });
      } else if (employee) {
        await updateRole({
          token,
          targetEmployeeId: employee._id,
          name: form.name,
          email: form.email,
          phone: form.phone,
          department: form.department as Dept,
          role: form.role as Role,
          designation: form.designation,
          isActive: form.isActive,
        });
        toast({ tone: "ok", text: "Profile saved." });
      }
    } catch (err: unknown) {
      setError(errorText(err, "Operation failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleIssue = async () => {
    if (!employee) return;
    setLoading(true);
    setError("");
    try {
      await issue(employee._id, { name: employee.name, employeeId: employee.employeeId, email: employee.email });
    } catch (err: unknown) {
      setError(errorText(err, "Could not create the invite link."));
    } finally {
      setLoading(false);
      setConfirmIssue(false);
    }
  };

  const accessText =
    employee?.access === "active"
      ? "Active: has a password"
      : employee?.access === "invited"
        ? "Invited: waiting for them to use the link"
        : employee?.access === "invite_expired"
          ? "Invite expired: send a new one"
          : "Not invited: can't sign in";
  const issueLabel = employee?.access === "active" ? "Reset access" : "Send invite";
  const title = mode === "add" ? "Add user" : `Manage ${employee?.name ?? "user"}`;

  return (
    <>
      <Drawer
        open
        onClose={onClose}
        title={title}
        description={mode === "add" ? "They get a personal invite link to set their password." : undefined}
        busy={loading}
        footer={
          invite && mode === "add" ? (
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={onClose} disabled={loading}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form="employee-form" loading={loading}>
                {mode === "add" ? "Add and create invite link" : "Save changes"}
              </Button>
            </>
          )
        }
      >
        {invite && mode === "add" ? (
          <InviteShownOnce
            name={invite.name}
            link={invite.link}
            expiresAt={invite.expiresAt}
            employeeId={invite.employeeId}
            email={invite.email}
            onDone={() => setInvite(null)}
          />
        ) : (
          <form id="employee-form" onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {invite && (
              <InviteShownOnce
                name={invite.name}
                link={invite.link}
                expiresAt={invite.expiresAt}
                employeeId={invite.employeeId}
                email={invite.email}
                onDone={() => setInvite(null)}
              />
            )}
            {error && <Banner tone="late">{error}</Banner>}
            {isSelf && <Banner tone="info">You can&apos;t change your own role, department or status.</Banner>}

            <Field label="Employee ID" htmlFor="emp-id" required>
              <Input
                id="emp-id"
                mono
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                disabled={mode === "manage"}
                required
              />
            </Field>
            <Field label="Full name" htmlFor="emp-name" required>
              <Input id="emp-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </Field>
            <Field label="Work email" htmlFor="emp-email" required>
              <Input id="emp-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
            </Field>
            <Field label="Phone" htmlFor="emp-phone" hint="Visible to admins only" required>
              <Input id="emp-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </Field>
            <Field label="Department" htmlFor="emp-dept" hint={isSelf ? "You can't change your own department" : undefined}>
              <Select id="emp-dept" value={form.department} disabled={isSelf} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {formatDepartment(d)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Designation" htmlFor="emp-designation" required>
              <Input
                id="emp-designation"
                placeholder="e.g. Sourcing Manager"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                required
              />
            </Field>
            <Field label="Role" htmlFor="emp-role" hint={isSelf ? "You can't change your own role" : undefined}>
              <Select id="emp-role" value={form.role} disabled={isSelf} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            </Field>
            {mode === "manage" && (
              <Field label="Status" htmlFor="emp-status" hint={isSelf ? "You can't change your own status" : undefined}>
                <Select
                  id="emp-status"
                  value={form.isActive ? "ACTIVE" : "INACTIVE"}
                  disabled={isSelf}
                  onChange={(e) => setForm({ ...form, isActive: e.target.value === "ACTIVE" })}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Deactivated</option>
                </Select>
              </Field>
            )}

            {mode === "manage" && employee && !isSelf && (
              <div style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="t-over">Sign-in</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <span className="t-sm soft">{accessText}</span>
                  <Button variant="secondary" size="sm" icon={KeyRound} onClick={() => setConfirmIssue(true)} disabled={loading}>
                    {issueLabel}
                  </Button>
                </div>
              </div>
            )}
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={confirmIssue}
        title={employee?.access === "active" ? "Reset access?" : "Send an invite link?"}
        body={`Issue a new invite link? This signs ${employee?.name ?? "this person"} out everywhere and their old password stops working until they use the new link.`}
        confirmLabel={issueLabel}
        tone="danger"
        busy={loading}
        onConfirm={handleIssue}
        onCancel={() => setConfirmIssue(false)}
      />
    </>
  );
}

// ─── Permissions ───────────────────────────────────────────────────
function MatrixTab({ token }: { token: string }) {
  const permissions = useQuery(api.employees.getPermissions, { token });
  const updatePermission = useMutation(api.employees.updatePermission);
  const [designation, setDesignation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (permissions === undefined) {
    return (
      <Card>
        <div aria-busy="true" role="status" className="skel" style={{ height: 160 }} />
      </Card>
    );
  }

  const empty = { canCreateStore: false, canLockSam: false, canUpdateTasks: false, canToggleComplete: false, canEditSettings: false };

  const handleToggle = async (name: string, key: (typeof PERMISSION_COLUMNS)[number]["key"], current: boolean) => {
    const record = permissions.find((p) => p.designationOrRole === name) ?? empty;
    setBusy(true);
    setError("");
    try {
      await updatePermission({
        token,
        designationOrRole: name,
        canCreateStore: record.canCreateStore,
        canLockSam: record.canLockSam,
        canUpdateTasks: record.canUpdateTasks,
        canToggleComplete: record.canToggleComplete,
        canEditSettings: record.canEditSettings,
        [key]: !current,
      });
    } catch (err: unknown) {
      setError(errorText(err, "Failed to update permission"));
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!designation.trim()) return;
    setBusy(true);
    setError("");
    try {
      await updatePermission({ token, designationOrRole: designation.trim(), ...empty });
      setDesignation("");
    } catch (err: unknown) {
      setError(errorText(err, "Failed to add designation"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Banner tone="warn">
        Saved, not yet enforced. Today access follows department and role only; this grid is stored for when it&apos;s switched on. Super Admin and
        Admin roles always have full access.
      </Banner>
      <Card
        title="Permissions by designation"
        actions={
          <form onSubmit={handleAdd} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <label htmlFor="new-designation-input" className="sr-only">
              New designation
            </label>
            <Input
              id="new-designation-input"
              placeholder="e.g. Projects Lead"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              style={{ width: 240, height: 36 }}
              required
            />
            <Button type="submit" variant="secondary" size="sm" loading={busy}>
              Add designation
            </Button>
          </form>
        }
        padded={false}
      >
        <p className="t-sm muted" style={{ margin: 0, padding: "12px 20px 0" }}>
          Changes save as you switch them.
        </p>
        {error && (
          <div style={{ padding: "12px 20px 0" }}>
            <Banner tone="late">{error}</Banner>
          </div>
        )}
        {permissions.length === 0 ? (
          <EmptyState icon={KeyRound} title="No designations yet" body="Add one above to start." />
        ) : (
          <div className="tbl-box" style={{ marginTop: 12 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Designation</th>
                  {PERMISSION_COLUMNS.map((c) => (
                    <th key={c.key} scope="col" style={{ textAlign: "center" }}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissions.map((perm) => (
                  <tr key={perm._id}>
                    <th scope="row" style={{ textAlign: "left", color: "var(--ink)", fontWeight: 600 }}>
                      {perm.designationOrRole}
                    </th>
                    {PERMISSION_COLUMNS.map((c) => {
                      const val = perm[c.key] === true;
                      return (
                        <td key={c.key} style={{ textAlign: "center" }}>
                          <input
                            type="checkbox"
                            role="switch"
                            className="switch"
                            aria-label={`${c.label} for ${perm.designationOrRole}`}
                            checked={val}
                            disabled={busy}
                            onChange={() => handleToggle(perm.designationOrRole, c.key, val)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

// ─── Task standards ────────────────────────────────────────────────
function StandardsTab({ token }: { token: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const standards = useQuery(api.employees.listStandards, { token });
  const updateStandard = useMutation(api.employees.updateStandard);
  const createStandard = useMutation(api.employees.createStandard);
  const deleteStandard = useMutation(api.employees.deleteStandard);

  const isSuper = user?.role === "SuperAdmin" || user?.department === "Admin";
  const departments = DEPARTMENTS.filter((d) => d !== "Admin");
  const allowedDepts = departments.filter((d) => isSuper || (user?.role === "Admin" && user?.department === d));

  const [adding, setAdding] = useState(false);
  const [newDept, setNewDept] = useState<string>(allowedDepts[0] ?? "Projects");
  const [newTaskName, setNewTaskName] = useState("");
  const [newOffset, setNewOffset] = useState(15);
  const [newDescription, setNewDescription] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDept, setEditDept] = useState("");
  const [editTaskName, setEditTaskName] = useState("");
  const [editOffset, setEditOffset] = useState(0);
  const [editDescription, setEditDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: Id<"task_standards">; name: string } | null>(null);

  if (standards === undefined) {
    return (
      <Card>
        <div aria-busy="true" role="status" className="skel" style={{ height: 160 }} />
      </Card>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskName.trim()) return;
    setLoading(true);
    setError("");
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
      setAdding(false);
      toast({ tone: "ok", text: "Standard added." });
    } catch (err: unknown) {
      setError(errorText(err, "Failed to create standard"));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (id: Id<"task_standards">, current: { department: string; taskName: string; offsetDays: number; description: string }) => {
    if (
      editDept === current.department &&
      editTaskName === current.taskName &&
      editOffset === current.offsetDays &&
      editDescription === current.description
    ) {
      setEditingId(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      await updateStandard({ token, standardId: id, department: editDept, taskName: editTaskName, offsetDays: editOffset, description: editDescription });
      setEditingId(null);
      toast({ tone: "ok", text: "Standard updated." });
    } catch (err: unknown) {
      setError(errorText(err, "Failed to update standard"));
    } finally {
      setLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setLoading(true);
    try {
      await deleteStandard({ token, standardId: deleteTarget.id });
      toast({ tone: "ok", text: "Standard deleted." });
      if (editingId === deleteTarget.id) setEditingId(null);
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast({ tone: "error", text: errorText(err, "Failed to delete standard") });
    } finally {
      setLoading(false);
    }
  };

  const startEdit = (std: (typeof standards)[number]) => {
    setEditingId(std._id);
    setEditDept(std.department);
    setEditTaskName(std.taskName);
    setEditOffset(std.offsetDays);
    setEditDescription(std.description || "");
    setError("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card
        title="Task standards"
        actions={
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
            Add standard
          </Button>
        }
        padded={false}
      >
        <p className="t-sm soft" style={{ margin: 0, padding: "16px 20px 0" }}>
          When BD signs a site&apos;s agreement, one task is created per standard below, due the set number of days later. Changes apply to sites
          signed after you save; existing tasks keep their dates.
        </p>

        {adding && (
          <form
            onSubmit={handleCreate}
            style={{ margin: 20, border: "1px solid var(--line)", borderRadius: 12, padding: 18, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface-2)" }}
          >
            {error && <Banner tone="late">{error}</Banner>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14 }}>
              <Field label="Task name" htmlFor="new-std-name" required>
                <Input id="new-std-name" placeholder="e.g. HVAC installation" value={newTaskName} onChange={(e) => setNewTaskName(e.target.value)} required />
              </Field>
              <Field label="Department" htmlFor="new-std-dept" hint={isSuper ? undefined : "Department admins see only their own"}>
                <Select id="new-std-dept" value={newDept} onChange={(e) => setNewDept(e.target.value)}>
                  {(isSuper ? departments : allowedDepts).map((d) => (
                    <option key={d} value={d}>
                      {formatDepartment(d)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Days after agreement" htmlFor="new-std-offset" required>
                <Input
                  id="new-std-offset"
                  type="number"
                  mono
                  min={1}
                  max={180}
                  value={newOffset}
                  onChange={(e) => setNewOffset(parseInt(e.target.value) || 0)}
                  required
                />
              </Field>
            </div>
            <Field label="Notes for the team (optional)" htmlFor="new-std-description">
              <Textarea id="new-std-description" rows={2} value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
            </Field>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <Button variant="secondary" onClick={() => setAdding(false)} disabled={loading}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" loading={loading}>
                Save standard
              </Button>
            </div>
          </form>
        )}

        {standards.length === 0 ? (
          <EmptyState icon={Pencil} title="No task standards yet" body="Add one above to set the tasks each new agreement creates." />
        ) : (
          <div className="tbl-box" style={{ marginTop: 12 }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col">Task</th>
                  <th scope="col">Due</th>
                  <th scope="col">Notes</th>
                  <th scope="col" style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {standards.map((std) => {
                  const allowed = isSuper || (user?.role === "Admin" && user?.department === std.department);
                  if (editingId === std._id) {
                    return (
                      <tr key={std._id}>
                        <td>
                          <Select aria-label="Department" value={editDept} disabled={loading || !isSuper} onChange={(e) => setEditDept(e.target.value)}>
                            {departments.map((d) => (
                              <option key={d} value={d}>
                                {formatDepartment(d)}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td>
                          <Input aria-label="Task name" value={editTaskName} disabled={loading} onChange={(e) => setEditTaskName(e.target.value)} required />
                        </td>
                        <td>
                          <Input
                            aria-label="Days after agreement"
                            type="number"
                            mono
                            min={1}
                            max={180}
                            style={{ width: 96 }}
                            value={editOffset}
                            disabled={loading}
                            onChange={(e) => setEditOffset(parseInt(e.target.value) || 0)}
                          />
                        </td>
                        <td>
                          <Textarea aria-label="Notes" rows={2} value={editDescription} disabled={loading} onChange={(e) => setEditDescription(e.target.value)} />
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                            <Button variant="ghost" size="sm" onClick={() => setEditingId(null)} disabled={loading}>
                              Cancel
                            </Button>
                            <Button variant="danger-outline" size="sm" icon={Trash2} onClick={() => setDeleteTarget({ id: std._id, name: std.taskName })} disabled={loading}>
                              Delete
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              loading={loading}
                              onClick={() =>
                                handleSave(std._id, {
                                  department: std.department,
                                  taskName: std.taskName,
                                  offsetDays: std.offsetDays,
                                  description: std.description || "",
                                })
                              }
                            >
                              Save
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={std._id}>
                      <td>
                        <span className="pill">{formatDepartment(std.department)}</span>
                      </td>
                      <th scope="row" style={{ textAlign: "left", fontWeight: 600, color: "var(--ink)" }}>
                        {std.taskName}
                      </th>
                      <td className="num">+{std.offsetDays}d</td>
                      <td style={{ maxWidth: 320 }}>
                        <span className="t-sm muted" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                          {std.description || "—"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        {allowed ? (
                          <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(std)}>
                            Edit
                          </Button>
                        ) : (
                          <span className="t-xs muted">View only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this standard?"
        body={`${deleteTarget?.name ?? "This standard"} will no longer create a task for new agreements. Existing tasks keep their dates.`}
        confirmLabel="Delete standard"
        tone="danger"
        busy={loading}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

// ─── Store registry ────────────────────────────────────────────────
function StoresTab({ token, isAdmin }: { token: string; isAdmin: boolean }) {
  const stores = useQuery(api.stores.listStores, { token });
  const deleteStore = useMutation(api.stores.deleteStore);
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ _id: Id<"stores">; storeId: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (stores === undefined) {
    return (
      <Card>
        <div aria-busy="true" role="status" className="skel" style={{ height: 160 }} />
      </Card>
    );
  }

  const q = search.trim().toLowerCase();
  const filtered = stores.filter((s) => !q || s.storeId.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteStore({ token, storeId: deleteTarget._id });
      toast({ tone: "ok", text: "Store deleted." });
      setDeleteTarget(null);
    } catch (err: unknown) {
      toast({ tone: "error", text: errorText(err, "Failed to delete store") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card
        title={`Store registry · ${filtered.length} of ${stores.length}`}
        actions={
          <Button as="link" to="/dashboard/stores/new" variant="primary" size="sm" icon={Plus}>
            New site
          </Button>
        }
        padded={false}
      >
        <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--line)", maxWidth: 420 }}>
          <Input type="search" aria-label="Search stores" placeholder="Search by ID or name" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={Link2} title="No stores match your search" />
        ) : (
          <div className="tbl-box">
            <table className="tbl" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col">Store ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <span className="id">{s.storeId}</span>
                    </td>
                    <th scope="row" style={{ textAlign: "left", fontWeight: 400 }}>
                      <Link to={`/dashboard/stores/${s._id}`} className="row-link">
                        {s.name}
                      </Link>
                    </th>
                    <td>
                      <span className={getStatusChipClass(s.status)}>{formatStatus(s.status)}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        <Button as="link" to={`/dashboard/stores/${s._id}/edit`} variant="secondary" size="sm" icon={Pencil}>
                          Edit
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="danger-outline"
                            size="sm"
                            icon={Trash2}
                            onClick={() => setDeleteTarget({ _id: s._id, storeId: s.storeId, name: s.name })}
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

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
        busy={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
