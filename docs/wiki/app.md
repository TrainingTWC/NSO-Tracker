# What the app does

NSO Tracker is an **internal Third Wave Coffee tool** for opening new stores (NSO = new store opening). It follows each site from the BD deal pipeline to opening day, makes each department accountable for its tasks and deadlines, and records every date slip.

## Walkthrough, from login

1. You sign in with Employee ID + work email + password. Only people a Super Admin invited have a password.
2. First time: open the personal invite link your admin sent, enter your Employee ID + email, choose a password (10+ characters) and you are in. After that you sign in normally. 24-hour session.
3. The Dashboard shows every site by stage, with delay counts.
4. Stores, Map and Gantt views list sites by city, status and timeline.
5. BD users create a site in the pipeline and fill in its deal dates, then move it through LOI signed and SAM approved.
6. BD signs the agreement, which creates the department task checklist with deadlines from the standard timelines.
7. Each department updates or completes only its own tasks. Every date change needs a reason and is saved in the snag ledger.
8. The projected opening date and store status update themselves as tasks move, up to Handover Ready and Opened.
9. Opened and dropped stores are locked against further changes.
10. Analytics shows department delays, and admins manage users, permissions, standard timelines and deletions in the Admin area (the sidebar item called "Admin"; the route is still `/dashboard/editing`).

## Store lifecycle

`PIPELINE → LOI_SIGNED → SAM_APPROVED → AGREEMENT_SIGNED` (via *Sign agreement*, which generates tasks) `→ OPS_APPROVED → UNDER_CONSTRUCTION → HANDOVER_READY → OPENED`. A site can go to `DROPPED` from any stage before opened. The last three stages move automatically from task completion. Opened/dropped are locked.

Departments: Admin, BD, Legal, Finance, Projects, SupplyChain, HR, Training, NSO_Ops.

## Who can do what

- **Everyone logged in:** read stores, tasks, history, metrics.
- **A department:** edit/complete only its own tasks. BD also creates and edits sites.
- **Admin** (department Admin, role SuperAdmin or role Admin): edit/delete stores, see the employee directory (includes phone numbers), bypass department limits on tasks. Role Admin may edit standard timelines for its own department only.
- **Super admin** (department Admin or role SuperAdmin): create/edit employees, edit the permissions matrix, edit every standard. Nobody can change their own role, department or active flag.

## Known quirks

- The permissions matrix (`role_permissions`) is stored and editable but the server never reads it. Real access is by department and role only.
- The browser is never told the user's *role* (only department), so role-based screens only light up for department Admin.
