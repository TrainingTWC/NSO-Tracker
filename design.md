 # NSO Tracker UI/UX Design & Theming Specification

This document details the exact visual guidelines, tokens, typography, component hierarchies, and interactive states to create a highly premium, modern, and reactive web application.

---

## 1. Core Visual Tokens

### Typography
- **Primary Font:** `Inter`, Sans-Serif (for high readability in data tables, task lists, and descriptions).
- **Display Font:** `Outfit`, Sans-Serif (for headings, store IDs, metrics, and page titles to add a high-end geometric character).
- **Code/Date Font:** `JetBrains Mono` (for ISO dates, timestamps, and store IDs to ensure clean alignment).

### Color System (Theme: Deep Space-Slate)
All colors use a dark mode base to emphasize the high-reactivity data feeds and dashboard widgets:
- **Base Background:** Slate-950 (`#0B0F19`) to Slate-900 (`#111827`) with a subtle radial gradient.
- **Surface Cards:** Translucent Slate-900/80 (`rgba(15, 23, 42, 0.75)`) with `backdrop-blur-md` and a thin border `rgba(255, 255, 255, 0.08)`.
- **Primary Accent:** Neon Indigo (`#6366F1`) to Electric Violet (`#8B5CF6`) gradients.
- **Success State:** Vibrant Mint Green (`#10B981`), glowing green text for early/on-schedule items.
- **Warning/Snag State:** Neon Crimson (`#EF4444`), glowing red text and soft red box-shadow for critical delays.
- **Draft/Pending State:** Gold Amber (`#F59E0B`) for drafts and unstarted tasks.

### Shadows & Borders
- **Borders:** Thin, crisp borders (`1px`) with variable opacity to define card hierarchies.
- **Glow Effects:** Subtle box-shadow glows on badges and active status indicators. E.g., `box-shadow: 0 0 12px rgba(16, 185, 129, 0.25)` for live states.

---

## 2. Key Interface Components

### 2.1 Web App Layout Grid
A split-screen layout with a persistent, collapsible sidebar and a main viewport:
```
+-------------------------------------------------------------+
| LOGO (Glow)   | Floating Glass Header (IST Clock & Profile) |
|---------------+---------------------------------------------|
| - Dashboard   |                                             |
| - Stores      |  [Main Page Content]                        |
| - Employees   |                                             |
| - Settings    |                                             |
|               |                                             |
+-------------------------------------------------------------+
```
- **IST Digital Clock:** Rendered in the top right header (`HH:MM:SS IST` dynamically ticking) to reinforce central operations timezone alignment.
- **User Profile Pill:** Shows employee initial, name, and their department tag (e.g., `Projects` in a colored border chip).

### 2.2 Dashboard Stats Grid
Four premium cards showing high-level operational metrics:
1. **Total Active Pipeline:** Overall stores count in `IN_PROGRESS` or `SAM_LOCKED`.
2. **Critical Snags Alert:** Active stores with Projected DOO exceeding Target DOO (highlighted in soft crimson).
3. **Average Opening Variance:** Calculated delayed days across the active stores (e.g., `+4.2 Days` average).
4. **Handover Ready:** Stores that completed 100% of tasks, awaiting live transition (glowing emerald badge).

### 2.3 The Animated Timeline Stepper (`<SnagLedger />`)
Instead of a standard vertical list, this is a clean visual timeline:
- A central vertical track (`w-0.5 bg-slate-800`).
- Interactive steps representing departments. Each step has:
  - An icon circle matching the department (e.g., scale icon for Legal, hammer for Projects).
  - Circle color:
    - *Completed:* Emerald green filled with white check.
    - *Pending & On Schedule:* Gray border, empty.
    - *Snagged:* Pulsing crimson border with alert icon.
  - Hovering over a step triggers a fade-in glassmorphic card listing the statutory deadline, current date, and a click-through to view details.

### 2.4 Task Workstream Table (Department Panel)
- Filterable tabs grouped by department.
- If a user belongs to "Legal", their tasks show an **"Update Timeline"** button. For other departments, it is disabled/hidden.
- Date inputs use custom picker styling. When a timeline change form is opened, a sliding sidebar/modal appears with the target input, a date picker, and a mandatory "Reason for Change" textarea.

---

## 3. Micro-Animations

- **Page Transitions:** Main router views fade and translate upward (`translate-y-2` to `translate-y-0`, `duration-300`).
- **Pulsing Dots:** Active snag warnings use CSS animation `pulse` to draw attention to critical bottlenecks.
- **Card Hover:** Cards lift up by `2px` and border opacity increases (`border-white/10` -> `border-white/20`).

---

## 4. UI Layout Mockups

### Login OTP Portal
- Centered minimal card with a dark backdrop mesh.
- Input fields: Simple, clean floating text labels.
- Button: Indigo gradient button that triggers a loading pulse spinner upon submitting OTP.

### Store Detail Overview Page
- **Header:** Large Store Name (e.g., `BLR-001 - Koramangala Cafe`) in geometric font.
- Target DOO vs. Projected DOO counter represented as a colored progress bar (Green to Red depending on variance).
- Tabs bar (Overview, Department Tasks, Snag Ledger) with sliding underline.
