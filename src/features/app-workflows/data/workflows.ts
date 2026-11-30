import type { Workflow } from '../types';

/** Multi-role workflows. Columns are time order; lanes are who (or what) acts. */
export const WORKFLOWS: Workflow[] = [
  {
    id: 'daily-report', title: 'A store sends a daily report', icon: 'ClipboardList',
    summary: 'From the store\'s upload to head office viewing, downloading or removing a wrong file.',
    lanes: ['manager', 'system', 'hr', 'super_admin'],
    source: ['src/pages/dashboard/DailyReports.tsx'],
    steps: [
      { id: 'a', lane: 'manager', col: 0, title: 'Upload Report/Invoice', detail: 'Title, type (Report, Invoice, Receipt, Letters, Other), the date the work happened and one or more files. Invoices can be tagged with vendors.', moduleId: 'reports', kind: 'action', status: 'verified' },
      { id: 'b', lane: 'system', col: 1, title: 'Files stored, report saved', detail: 'Files go to secure storage; the report is filed under its month and store. An activity entry is logged.', kind: 'automation', status: 'verified' },
      { id: 'c', lane: 'hr', col: 2, title: 'Appears live for head office', detail: 'The report shows at the top of the list for everyone whose scope includes that store, without reloading the page.', kind: 'notification', status: 'verified' },
      { id: 'd', lane: 'super_admin', col: 2, title: 'View or download', detail: 'View Details → View opens a file in a new tab; Download saves it.', kind: 'action', status: 'verified' },
      { id: 'e', lane: 'super_admin', col: 3, title: 'Remove a wrong file?', detail: 'Delete removes one file only (Super Admin or the submitter). The report keeps its other files.', kind: 'decision', status: 'verified' },
      { id: 'f', lane: 'manager', col: 3, title: 'Submitter can also remove it', detail: 'The person who uploaded the report can delete one of its files too.', kind: 'action', status: 'verified' },
    ],
    links: [['a', 'b'], ['b', 'c'], ['b', 'd'], ['d', 'e', 'wrong file'], ['c', 'f']],
  },
  {
    id: 'doc-alerts', title: 'Document expiry and follow-up emails', icon: 'MailWarning',
    summary: 'How a follow-up interval turns into one email per person, sent only once.',
    lanes: ['super_admin', 'system', 'hr', 'manager'],
    source: ['supabase/functions/document-expiry-alerts/index.ts', 'src/components/settings/DocumentSettingsPanel.tsx'],
    steps: [
      { id: 'a', lane: 'super_admin', col: 0, title: 'Set follow-up intervals', detail: 'Settings → Document Settings: days before expiry, for example 30, 14 and 7. Saving sends anything already due.', moduleId: 'settings', kind: 'action', status: 'verified' },
      { id: 'b', lane: 'system', col: 1, title: 'Daily check at 07:30 UTC', detail: 'Finds documents whose expiry or follow-up date has reached an interval or passed.', kind: 'automation', status: 'verified' },
      { id: 'c', lane: 'system', col: 2, title: 'Who should know?', detail: 'Super Admin: everything. HR: their access level. Store login: their store. Custom roles with Documents off and leavers\' documents are skipped.', kind: 'decision', status: 'verified' },
      { id: 'd', lane: 'super_admin', col: 3, title: 'Email: all documents', detail: 'One combined email with Overdue and Coming up tables.', kind: 'notification', status: 'verified' },
      { id: 'e', lane: 'hr', col: 3, title: 'Email: their scope', detail: 'Only documents of employees in their organisation or branches.', kind: 'notification', status: 'verified' },
      { id: 'f', lane: 'manager', col: 3, title: 'Email: their store', detail: 'Only their own store\'s employees.', kind: 'notification', status: 'verified' },
      { id: 'g', lane: 'system', col: 4, title: 'Remembered, never repeated', detail: 'Each interval (and "overdue") is sent once per document and date.', kind: 'end', status: 'verified' },
    ],
    links: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['c', 'e'], ['c', 'f'], ['d', 'g'], ['e', 'g'], ['f', 'g']],
  },
  {
    id: 'ts-unlock', title: 'Unlocking timesheets with a passcode', icon: 'KeyRound',
    summary: 'What a store sees when Timesheets & Rota is passcode-protected.',
    lanes: ['super_admin', 'manager', 'system'],
    source: ['src/lib/timesheetSecurity.ts', 'supabase/functions/resend-2fa/index.ts'],
    steps: [
      { id: 'a', lane: 'super_admin', col: 0, title: 'Choose the protection', detail: 'Settings → Security: Direct access, Passcode protected or 2FA enforced; set a master passcode and/or a passcode per store.', moduleId: 'settings', kind: 'action', status: 'verified' },
      { id: 'b', lane: 'manager', col: 1, title: 'Opens Scheduling', detail: 'If a passcode applies to the store, a passcode box appears first.', moduleId: 'scheduling', kind: 'action', status: 'verified' },
      { id: 'c', lane: 'system', col: 2, title: 'Server checks it', detail: 'Accepts the store\'s own passcode or the Super Admin master passcode. Nothing else.', kind: 'decision', status: 'verified' },
      { id: 'd', lane: 'manager', col: 3, title: 'Unlocked for 8 hours', detail: 'Long enough for a working shift.', kind: 'end', status: 'verified' },
      { id: 'e', lane: 'manager', col: 3, title: 'Wrong passcode: refused', detail: 'Stays locked. If the server cannot be reached it also stays locked.', kind: 'end', status: 'verified' },
    ],
    links: [['a', 'b'], ['b', 'c'], ['c', 'd', 'correct'], ['c', 'e', 'wrong']],
  },
  {
    id: 'custom-role', title: 'Creating a custom role and its login', icon: 'UserCog',
    summary: 'Super Admin builds a role with exactly the pages and apps it should open.',
    lanes: ['super_admin', 'system', 'external'],
    source: ['src/components/settings/CustomRolesManagement.tsx', 'supabase/functions/create-user/index.ts'],
    steps: [
      { id: 'a', lane: 'super_admin', col: 0, title: 'Fill in the role', detail: 'Name, base role, organisation / branches, page toggles, app access (Safe, Finance, Templates, E-Learning, Fuel) and the login\'s email, name and password.', moduleId: 'settings', kind: 'action', status: 'verified' },
      { id: 'b', lane: 'system', col: 1, title: 'Email already used?', detail: 'Checked before anything is saved. One login per email.', kind: 'decision', status: 'verified' },
      { id: 'c', lane: 'system', col: 2, title: 'Role saved, login created', detail: 'If the login is refused the role is removed again.', kind: 'automation', status: 'verified' },
      { id: 'd', lane: 'external', col: 3, title: 'The person signs in', detail: 'Sidebar, Home grid and page guard all follow the same toggles; the database limits data to the role\'s scope.', kind: 'end', status: 'verified' },
    ],
    links: [['a', 'b'], ['b', 'c', 'free'], ['c', 'd']],
  },
  {
    id: 'leaver', title: 'When an employee leaves', icon: 'UserMinus',
    summary: 'Deactivating or deleting keeps history but stops them appearing going forward.',
    lanes: ['hr', 'super_admin', 'system'],
    source: ['src/components/employees/EmployeeList.tsx', 'src/hooks/useEmployees.ts', 'src/components/scheduling/TimesheetView.tsx'],
    steps: [
      { id: 'a', lane: 'hr', col: 0, title: 'Deactivate', detail: 'Reason, leaving date and notes.', moduleId: 'employees', kind: 'action', status: 'verified' },
      { id: 'b', lane: 'super_admin', col: 0, title: 'Or Delete', detail: 'If they have timesheets they are deactivated instead, so pay history is kept.', moduleId: 'employees', kind: 'decision', status: 'verified' },
      { id: 'c', lane: 'system', col: 1, title: 'Login blocked', detail: 'Their account can no longer sign in.', kind: 'automation', status: 'verified' },
      { id: 'd', lane: 'system', col: 2, title: 'Timesheets', detail: 'Still shown in weeks and months where they have hours; hidden from later periods. Totals are unchanged.', moduleId: 'scheduling', kind: 'end', status: 'verified' },
      { id: 'e', lane: 'system', col: 2, title: 'Documents and emails', detail: 'Their folder shows the leaving reason; their documents no longer trigger expiry emails.', moduleId: 'documents', kind: 'end', status: 'verified' },
    ],
    links: [['a', 'c'], ['b', 'c'], ['c', 'd'], ['c', 'e']],
  },
  {
    id: 'fuel-data', title: 'Fuel prices from source to saved locations', icon: 'Fuel',
    summary: 'How new pump prices arrive and reach each person\'s saved locations and charts.',
    lanes: ['system', 'super_admin', 'external'],
    source: ['supabase/functions/fuel-prices/index.ts', 'src/components/niza-fuel/SavedLocations.tsx'],
    steps: [
      { id: 'a', lane: 'system', col: 0, title: 'Hourly check', detail: 'Asks whether new prices were published; downloads nothing otherwise.', kind: 'automation', status: 'verified' },
      { id: 'b', lane: 'super_admin', col: 0, title: 'Or check by hand', detail: 'Niza Fuel → Data & Refresh.', moduleId: 'fuel', kind: 'action', status: 'verified' },
      { id: 'c', lane: 'system', col: 1, title: 'Saved copy replaced', detail: 'New prices replace the saved copy; stations that disappeared are removed.', kind: 'automation', status: 'verified' },
      { id: 'd', lane: 'external', col: 2, title: 'Saved locations, pins and charts', detail: 'Every login with Niza Fuel sees its own saved locations and pins with the new prices instantly.', moduleId: 'fuel', kind: 'end', status: 'verified' },
    ],
    links: [['a', 'c'], ['b', 'c'], ['c', 'd']],
  },
];

export const LANE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin', hr: 'HR', manager: 'Store account', employee: 'Employee', system: 'Niza Cloud (automatic)', external: 'Signed-in user',
};
