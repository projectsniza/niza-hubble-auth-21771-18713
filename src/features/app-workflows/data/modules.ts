import type { AppId, Feature } from '../types';
import { f, SA, ADMINS, STAFF_OPS, ALL } from './helpers';

/**
 * Module catalogue: Module → Screen (route) → Feature.
 * - Every screen's full list of controls comes from inventory.ts (generated from the JSX).
 * - `features` below are hand-written explanations, only for behaviour read in the code.
 *   depth 'deep' = explained feature by feature; 'standard' = summary + generated control list;
 *   'outline' = generated control list only.
 */
export interface ScreenDef {
  route: string;
  name: string;
  summary: string;
  submodule?: string;
  depth: 'deep' | 'standard' | 'outline';
  features?: Feature[];
  notes?: string[];
}

export interface ModuleDef {
  id: string;
  name: string;
  app: AppId;
  icon: string;
  tagline: string;
  screens: ScreenDef[];
  related?: string[];
}

export const MODULES: ModuleDef[] = [
  // ------------------------------------------------------------------ Niza HR: people
  {
    id: 'home', name: 'Home & Overview', app: 'hr', icon: 'Home', tagline: 'Start page, module grid and company overview',
    related: ['employees', 'reports', 'scheduling'],
    screens: [
      { route: '/dashboard', name: 'Home', depth: 'outline', summary: 'Module grid filtered by role. Employees see their own dashboard instead (shifts, quick clock-in, quick actions).' },
      { route: '/dashboard/overview', name: 'Overview', depth: 'outline', summary: 'Company overview dashboard.' },
      { route: '/dashboard/visualization', name: 'Visualization', depth: 'outline', summary: 'Super Admin only visual overview.' },
      { route: '/dashboard/notifications', name: 'Notifications', depth: 'outline', summary: 'Activity notifications for the signed-in user.' },
    ],
  },
  {
    id: 'employees', name: 'Employee Hub', app: 'hr', icon: 'Users', tagline: 'Staff records, onboarding, accounts and leavers',
    related: ['documents', 'scheduling', 'settings'],
    screens: [
      {
        route: '/dashboard/employees', name: 'Employee Hub', depth: 'deep',
        summary: 'Every employee in scope with status, filters and actions.',
        features: [
          f('emp-deactivate', 'Deactivate employee', 'dialog', 'Marks the person as having left.', {
            how: 'Choose a reason (for example Resigned, End of Contract, Redundancy, Gross Misconduct, Mutual Agreement, Temporarily Suspended), an optional leaving date and notes.',
            outcome: 'Status becomes inactive and their login is blocked. They stay in the history of weeks and months they worked, but are no longer listed in timesheets for periods with nothing recorded.',
            source: 'src/components/employees/EmployeeList.tsx', status: 'verified',
          }),
          f('emp-delete', 'Delete employee', 'button', 'Removes a person added by mistake.', {
            roles: SA,
            outcome: 'If the person has any timesheets they are deactivated instead (status terminated, login blocked) so their pay history is kept. Only someone with no timesheets is really deleted.',
            source: 'src/hooks/useEmployees.ts', status: 'verified',
          }),
          f('emp-reactivate', 'Reactivate', 'button', 'Brings a deactivated person back.', { roles: SA, source: 'src/components/employees/EmployeeList.tsx', status: 'partial' }),
        ],
      },
      { route: '/dashboard/employees/:id', name: 'Employee profile', depth: 'outline', summary: 'One employee: details, documents and history. Shows the deactivation reason when they have left.' },
      { route: '/dashboard/add-employee', name: 'Add employee', depth: 'outline', summary: 'Multi-step form to add a new employee.' },
      { route: '/dashboard/onboarding', name: 'Onboarding', depth: 'outline', summary: 'New starters in progress: details, contract, right to work and documents.' },
      { route: '/dashboard/onboarding/:id', name: 'Onboarding (one person)', depth: 'outline', summary: 'Continue one person\'s onboarding.' },
      { route: '/dashboard/my-profile', name: 'My Profile', depth: 'outline', summary: 'The signed-in employee\'s own details.' },
    ],
  },
  {
    id: 'documents', name: 'Documents', app: 'hr', icon: 'FileText', tagline: 'Company and employee documents, expiry follow-ups and audit checklist',
    related: ['employees', 'settings'],
    screens: [
      {
        route: '/dashboard/documents', name: 'Documents library', depth: 'deep',
        summary: 'Folders go Employee Documents → Organisation → Store → Employee. HR sees only their scope.',
        features: [
          f('doc-password', 'Password check on opening', 'security', 'Asks for the account password each time Documents is opened.', {
            dependsOn: ['Settings → Business Rules (per role, on by default)'], source: 'src/components/documents/DocumentsPasswordGate.tsx', status: 'verified',
          }),
          f('doc-cards', 'Overdue / Upcoming / Total cards', 'button', 'Counts of documents past their expiry or follow-up date, and those inside the longest follow-up interval.', {
            how: 'Click a card.', outcome: 'Opens the company-wide list for that status. Clicking a document opens its folder.',
            dependsOn: ['Document Settings → Follow-up Intervals'], source: 'src/pages/dashboard/Documents.tsx', status: 'verified',
          }),
          f('doc-tabs', 'Tabs', 'tab', 'Switch between views.', {
            options: ['All Documents', 'Staff Document Checklist (Audit)', 'Overdue', 'Upcoming', 'Submissions (Super Admin)', 'Recycle Bin (Super Admin)'],
            source: 'src/pages/dashboard/Documents.tsx', status: 'verified',
          }),
          f('doc-upload', 'Upload / New Folder', 'upload', 'Add files or folders.', {
            how: 'Open a folder first. Files can also be dragged and dropped (folders too).', restrictions: ['Hidden at the top level: only inside a folder'],
            source: 'src/pages/dashboard/Documents.tsx', status: 'verified',
          }),
          f('doc-delete', 'Delete document', 'button', 'Moves the document to the Recycle Bin.', {
            roles: SA, outcome: 'Restorable for 90 days from the Recycle Bin.', restrictions: ['HR and store accounts cannot delete'], source: 'src/pages/dashboard/Documents.tsx', status: 'verified',
          }),
          f('doc-protected', 'Protected folders', 'status', 'Organisation, store, employee and system folders show a lock and cannot be deleted, to keep compliance history.', { source: 'src/pages/dashboard/Documents.tsx', status: 'verified' }),
          f('doc-status', 'Leaver badges', 'status', 'Folders of people who left show their reason (Resigned, Redundancy, …) or "Deleted Employee".', { source: 'src/pages/dashboard/Documents.tsx', status: 'verified' }),
          f('doc-alerts', 'Expiry and follow-up emails', 'automation', 'A daily job emails people about documents reaching a follow-up interval or going overdue.', {
            outcome: 'One combined email per person: Super Admin gets everything, HR their scope, store logins their store. Logins whose custom role has Documents off get none. Each step is sent once.',
            dependsOn: ['Document Settings', 'document-expiry-alerts function', 'daily schedule (07:30 UTC)'], source: 'supabase/functions/document-expiry-alerts/index.ts', status: 'verified',
          }),
        ],
      },
      { route: '/dashboard/documents/submit', name: 'Submit documents', depth: 'outline', summary: 'Store and staff upload documents for HR to approve.' },
      { route: '/dashboard/documents/todo', name: 'Documents to do', depth: 'outline', summary: 'Documents waiting for action.' },
    ],
  },
  // ------------------------------------------------------------------ Niza HR: operations
  {
    id: 'reports', name: 'Daily Reports', app: 'hr', icon: 'ClipboardList', tagline: 'Reports, invoices and receipts sent in by each store',
    related: ['sales', 'home'],
    screens: [
      {
        route: '/dashboard/daily-reports', name: 'Daily Reports', depth: 'deep',
        summary: 'List and folder views of everything stores submit. Store accounts see their own; HR and Super Admin see their scope.',
        features: [
          f('dr-upload', 'Upload Report/Invoice', 'form', 'Send one or more files to head office.', {
            roles: STAFF_OPS, options: ['Report', 'Invoice', 'Receipt', 'Letters', 'Other (with a custom type name)'],
            how: 'Enter a title, pick the type and the date the work happened, attach files. For invoices, tag vendors (Manage Vendors adds them).',
            outcome: 'Filed under that month in Folder View and shown to admins straight away.', restrictions: ['Title and at least one file are required'],
            source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified',
          }),
          f('dr-filters', 'Search and filters', 'filter', 'Narrow the list.', { options: ['Search by title', 'Report month', 'Report date', 'By organisation / by branch (Super Admin, HR)'], source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified' }),
          f('dr-paging', 'Show more', 'pagination', 'The list shows 50 cards at a time; the newest reports load first and older ones follow in the background.', { source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified' }),
          f('dr-folder', 'Folder View', 'navigation', 'Browse Stores → Type → (Vendor, for invoices) → Month → date filter.', { source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified' }),
          f('dr-view', 'View / Download a file', 'button', 'In View Details each attached file has View (opens in a new tab) and Download.', { source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified' }),
          f('dr-file-delete', 'Delete one file', 'button', 'Removes a single wrong attachment; the report keeps its other files.', {
            roles: ['super_admin', 'hr', 'manager'], restrictions: ['Only a Super Admin or the person who submitted the report'], outcome: 'Asks to confirm, warns when it is the last file, then removes the file and its stored copy.',
            source: 'src/pages/dashboard/DailyReports.tsx', status: 'verified',
          }),
          f('dr-delete', 'Delete report', 'button', 'Removes the whole report after confirmation.', { source: 'src/pages/dashboard/DailyReports.tsx', status: 'partial' }),
        ],
      },
    ],
  },
  {
    id: 'sales', name: 'Sales Analysis', app: 'hr', icon: 'BarChart3', tagline: 'Daily sales figures per store, comparisons and uploads',
    related: ['reports', 'analysis'],
    screens: [
      { route: '/dashboard/daily-summary', name: 'Sales Analysis', depth: 'standard', summary: 'Daily summaries per store (net, fuel and shop sales, customers, cash, ATM, paid outs) with charts, branch comparison and yearly comparison.' },
      { route: '/dashboard/daily-sales-upload', name: 'Daily Sales Upload', depth: 'outline', summary: 'Stores upload the daily till file.' },
    ],
  },
  {
    id: 'scheduling', name: 'Scheduling & Timesheets', app: 'hr', icon: 'Calendar', tagline: 'Rota, weekly and monthly timesheets, holiday balance',
    related: ['attendance', 'payroll', 'employees', 'settings'],
    screens: [
      {
        route: '/dashboard/scheduling', name: 'Scheduling', depth: 'deep',
        summary: 'Weekly timesheets, monthly consolidation (payroll period 21st → 20th), rotas, shifts, holiday balance and reports.',
        features: [
          f('ts-lock', 'Passcode / 2-step lock', 'security', 'Store accounts may have to unlock scheduling first.', {
            options: ['Direct access', 'Passcode protected', '2FA enforced'],
            how: 'Enter the store\'s passcode or the Super Admin master passcode.', outcome: 'Unlocked for 8 hours. A wrong passcode is always refused (checked on the server).',
            dependsOn: ['Settings → Security → Timesheets & Rota Access Verification'], source: 'src/lib/timesheetSecurity.ts + supabase/functions/resend-2fa', status: 'verified',
          }),
          f('ts-leavers', 'People who have left', 'status', 'Shown only in weeks and months where something was recorded for them; hidden afterwards. No hours are recalculated.', { source: 'src/components/scheduling/TimesheetView.tsx', status: 'verified' }),
          f('ts-monthlock', 'Month lock', 'security', 'A locked payroll month cannot be edited, except by a Super Admin.', { source: 'src/components/scheduling/TimesheetView.tsx', status: 'verified' }),
          f('ts-holiday', 'Holiday Balance', 'export', 'Balance per employee for the holiday year with two Excel exports (the Time Sheet tracker format and a clearer summary).', { source: 'src/components/scheduling/holiday', status: 'verified' }),
        ],
      },
    ],
  },
  {
    id: 'attendance', name: 'Holiday Diary & Clock-ins', app: 'hr', icon: 'MapPin', tagline: 'Leave requests, clock in and out',
    related: ['scheduling', 'payroll'],
    screens: [
      { route: '/dashboard/attendance', name: 'Holiday Diary', depth: 'outline', summary: 'Leave requests, approvals and leave types.' },
      { route: '/dashboard/clock-ins', name: 'Clock-ins', depth: 'outline', summary: 'Clock in / out (employees) and clock-in records (managers and admins).' },
    ],
  },
  { id: 'payroll', name: 'Payroll', app: 'hr', icon: 'DollarSign', tagline: 'Payroll records and pay slips', related: ['scheduling'],
    screens: [{ route: '/dashboard/payroll', name: 'Payroll / Pay Slips', depth: 'outline', summary: 'Payroll for admins; employees see their own pay slips.' }] },
  { id: 'performance', name: 'Performance', app: 'hr', icon: 'TrendingUp', tagline: 'Reviews and performance tracking', related: ['employees'],
    screens: [{ route: '/dashboard/performance', name: 'Performance', depth: 'outline', summary: 'Performance reviews.' }] },
  {
    id: 'store-ops', name: 'Store operations', app: 'hr', icon: 'Store', tagline: 'Drive-offs, lottery, maintenance, customer accounts, safety',
    related: ['reports', 'safe'],
    screens: [
      { route: '/dashboard/drive-offs', name: 'Drive-Offs', submodule: 'Forecourt', depth: 'outline', summary: 'Fuel drive-offs per store: date, pump, fuel type, amount, cashier and whether payment was received.' },
      { route: '/dashboard/lottery', name: 'Lottery', submodule: 'Shop', depth: 'outline', summary: 'Lottery games and daily stock per store: start stock, activated, returned and tickets sold.' },
      { route: '/dashboard/maintenance', name: 'Maintenance', submodule: 'Site', depth: 'outline', summary: 'Maintenance tickets with priority, status and closure notes.' },
      { route: '/dashboard/customer-accounts', name: 'Customer Accounts', submodule: 'Shop', depth: 'outline', summary: 'Customer credit accounts per store and payment requests.' },
      { route: '/dashboard/safety-tasks', name: 'Safety tasks', submodule: 'Site', depth: 'outline', summary: 'Safety tasks assigned to stores and staff.' },
      { route: '/dashboard/uk-compliance', name: 'UK Compliance', submodule: 'HR', depth: 'outline', summary: 'UK compliance records and checks.' },
    ],
  },
  {
    id: 'comms', name: 'Messages, Reminders & Events', app: 'hr', icon: 'MessageSquare', tagline: 'Internal messages, reminders and company news',
    related: ['home'],
    screens: [
      { route: '/dashboard/messages', name: 'Messages', depth: 'outline', summary: 'Internal messaging and action items.' },
      { route: '/dashboard/reminders', name: 'Reminders', depth: 'outline', summary: 'Personal and assigned reminders with due items.' },
      { route: '/dashboard/events', name: 'Events & News', depth: 'outline', summary: 'Company events and news posts.' },
    ],
  },
  {
    id: 'learning-hr', name: 'Training & Templates', app: 'hr', icon: 'GraduationCap', tagline: 'Training inside Niza HR and store templates',
    related: ['elearning', 'templates'],
    screens: [
      { route: '/dashboard/elearning', name: 'Training', depth: 'outline', summary: 'Training inside the HR app.' },
      { route: '/dashboard/store-templates', name: 'Store templates', depth: 'outline', summary: 'Templates shared with stores.' },
      { route: '/dashboard/templates', name: 'Templates', depth: 'outline', summary: 'Templates overview.' },
    ],
  },
  {
    id: 'settings', name: 'Settings', app: 'hr', icon: 'Settings', tagline: 'Profile, users, custom roles, security and module settings',
    related: ['employees', 'documents', 'scheduling', 'fuel'],
    screens: [
      {
        route: '/dashboard/settings', name: 'Settings', depth: 'deep',
        summary: 'Tabs depend on the role. Super Admin sees everything, including custom roles and security.',
        features: [
          f('set-profile', 'Profile', 'form', 'Email, display name and role.', {
            restrictions: ['Only a Super Admin can change email or display name; other logins see them read-only'],
            how: 'Super Admin: Change → enter the new email → type the 6-digit code sent to it.', source: 'src/pages/dashboard/Settings.tsx', status: 'verified',
          }),
          f('set-password', 'Change password', 'form', 'Set a new password. A Super Admin with system-wide 2-step on confirms with an emailed code.', { source: 'src/pages/dashboard/Settings.tsx', status: 'verified' }),
          f('set-custom-roles', 'Custom Roles', 'form', 'Build a role on a base role (Store Account, HR, Employee) with scope, page toggles and app access, and create its login.', {
            roles: SA, restrictions: ['One login per email: checked before anything is saved', 'Store Account roles need exactly one branch'],
            outcome: 'If the login is refused the role is removed again, so no empty role is left behind.', source: 'src/components/settings/CustomRolesManagement.tsx', status: 'verified',
          }),
          f('set-doc', 'Document Settings', 'setting', 'Follow-up intervals (days before expiry) and auto follow-ups on/off.', {
            roles: SA, outcome: 'Saving also sends any alert that is already due.', source: 'src/components/settings/DocumentSettingsPanel.tsx', status: 'verified',
          }),
          f('set-security', 'Security', 'security', 'System 2-step login, Timesheets & Rota access verification (direct / passcode / 2FA), master and per-store passcodes.', { roles: SA, source: 'src/components/settings/SecuritySettingsPanel.tsx', status: 'partial' }),
        ],
      },
    ],
  },
  // ------------------------------------------------------------------ other apps
  {
    id: 'fuel', name: 'Niza Fuel', app: 'fuel', icon: 'Fuel', tagline: 'UK pump prices, saved locations, pins and live charts',
    related: ['settings'],
    screens: [
      {
        route: '/niza-fuel', name: 'Fuel prices', depth: 'deep',
        summary: 'Tabs: Saved locations, Charts, Postcode or city, Latitude / longitude.',
        features: [
          f('fuel-saved', 'Saved locations', 'form', 'Each login keeps its own list; every card shows its details and current prices.', {
            how: 'Add location → name, postcode / city or coordinates, radius, fuel, sort and how many stations.', source: 'src/components/niza-fuel/SavedLocations.tsx', status: 'verified',
          }),
          f('fuel-pin', 'Pin stations', 'toggle', 'Highlight any number of stations inside a saved location.', { outcome: 'Pinned stations turn amber, get a Pinned tag and move to the top. Saved per login and location.', source: 'src/components/niza-fuel/StationResults.tsx', status: 'verified' }),
          f('fuel-tags', 'Price level tags', 'status', 'Compared with the average of the list.', { options: ['Cheapest: the lowest', 'Low: 1p or more under the average', 'Average: within 1p', 'High: 1p or more over'], source: 'src/lib/fuelLevels.ts', status: 'verified' }),
          f('fuel-cards', 'Cheapest / Average / Most expensive', 'calculation', 'Summary cards for the list, with the station and distance.', { source: 'src/components/niza-fuel/StationResults.tsx', status: 'verified' }),
          f('fuel-charts', 'Charts', 'chart', 'Live charts: UK figures, saved-location comparison, price ladder, UK spread, brands and cities. Refreshes every 5 minutes.', { source: 'src/components/niza-fuel/FuelCharts.tsx', status: 'verified' }),
        ],
        notes: ['Only a Super Admin, or a login whose custom role has Niza Fuel switched on, can open it.'],
      },
      { route: '/niza-fuel/data', name: 'Data & Refresh', depth: 'standard', summary: 'Super Admin only: when prices were published and loaded, and buttons to check for or load new prices.' },
    ],
  },
  { id: 'safe', name: 'Niza Safe', app: 'safe', icon: 'ShieldCheck', tagline: 'Risk, incidents, safety documents and tasks', related: ['store-ops'],
    screens: [
      { route: '/niza-safe', name: 'Safe home', depth: 'outline', summary: 'Health & safety overview.' },
      { route: '/niza-safe/risk-management', name: 'Risk management', depth: 'outline', summary: 'Risk assessments.' },
      { route: '/niza-safe/incident-management', name: 'Incidents', depth: 'outline', summary: 'Incident reports.' },
      { route: '/niza-safe/documents', name: 'Safety documents', depth: 'outline', summary: 'Safety documents library.' },
      { route: '/niza-safe/employees', name: 'Safe employees', depth: 'outline', summary: 'Employees in safety context.' },
      { route: '/niza-safe/tasks', name: 'Safety tasks', depth: 'outline', summary: 'Safety tasks.' },
    ] },
  { id: 'finance', name: 'Niza Finance', app: 'finance', icon: 'PoundSterling', tagline: 'Profit & loss calculator and saved reports',
    screens: [{ route: '/niza-finance', name: 'Finance', depth: 'outline', summary: 'Profit & loss calculator.' }] },
  { id: 'templates', name: 'Niza Templates', app: 'templates', icon: 'Palette', tagline: 'Brand templates and shared files', related: ['learning-hr'],
    screens: [
      { route: '/niza-templates', name: 'Templates home', depth: 'outline', summary: 'All template types.' },
      { route: '/niza-templates/id-cards', name: 'ID cards', depth: 'outline', summary: 'ID card designer.' },
      { route: '/niza-templates/business-cards', name: 'Business cards', depth: 'outline', summary: 'Business card designer.' },
      { route: '/niza-templates/invoices', name: 'Invoices', depth: 'outline', summary: 'Invoice template.' },
      { route: '/niza-templates/letterhead', name: 'Letterhead', depth: 'outline', summary: 'Letterhead template.' },
      { route: '/niza-templates/gift-cards', name: 'Gift cards', depth: 'outline', summary: 'Gift card designer.' },
      { route: '/niza-templates/email-signature', name: 'Email signature', depth: 'outline', summary: 'Email signature builder.' },
      { route: '/niza-templates/brand-settings', name: 'Brand settings', depth: 'outline', summary: 'Logos and brand colours used by templates.' },
      { route: '/niza-templates/shared', name: 'Shared templates', depth: 'standard', summary: 'Share a file with all stores, one organisation or one branch.' },
      { route: '/niza-templates/store-hr', name: 'Store & HR templates', depth: 'outline', summary: 'Templates per store.' },
    ] },
  { id: 'elearning', name: 'Niza E-Learning', app: 'elearning', icon: 'GraduationCap', tagline: 'Courses, assignments, assessments and certificates', related: ['learning-hr'],
    screens: [
      { route: '/niza-elearning', name: 'Learning home', depth: 'outline', summary: 'Overview.' },
      { route: '/niza-elearning/library', name: 'Course library', depth: 'outline', summary: 'All courses.' },
      { route: '/niza-elearning/my-courses', name: 'My courses', depth: 'outline', summary: 'Courses assigned to me.' },
      { route: '/niza-elearning/builder', name: 'Course builder', depth: 'outline', summary: 'Create courses.' },
      { route: '/niza-elearning/course/:courseId', name: 'Course viewer', depth: 'outline', summary: 'Take a course.' },
      { route: '/niza-elearning/assigned', name: 'Assigned courses', depth: 'outline', summary: 'Assignments.' },
      { route: '/niza-elearning/certificates', name: 'Certificates', depth: 'outline', summary: 'Certificates issued.' },
      { route: '/niza-elearning/assessments', name: 'Assessments', depth: 'outline', summary: 'Assessments.' },
      { route: '/niza-elearning/analytics', name: 'Learning analytics', depth: 'outline', summary: 'Learning analytics.' },
      { route: '/niza-elearning/settings', name: 'Learning settings', depth: 'outline', summary: 'E-learning settings.' },
    ] },
  { id: 'analysis', name: 'Niza Analysis', app: 'analysis', icon: 'LineChart', tagline: 'Till data refined for Xero, variances and supplier invoices', related: ['sales'],
    screens: [
      { route: '/niza-analysis', name: 'Analysis home', depth: 'outline', summary: 'Overview.' },
      { route: '/niza-analysis/daily-sales', name: 'Daily sales', depth: 'outline', summary: 'Daily sales admin.' },
      { route: '/niza-analysis/branch-formats', name: 'Branch formats', depth: 'outline', summary: 'Till file formats per branch.' },
      { route: '/niza-analysis/xero-export', name: 'Xero export', depth: 'outline', summary: 'Export for Xero.' },
      { route: '/niza-analysis/category-alerts', name: 'Category alerts', depth: 'outline', summary: 'New or unmapped categories.' },
      { route: '/niza-analysis/category-mappings', name: 'Category mappings', depth: 'outline', summary: 'Map till categories.' },
      { route: '/niza-analysis/email-agents', name: 'Email agents', depth: 'outline', summary: 'Automatic email intake.' },
      { route: '/niza-analysis/supplier-ledger', name: 'Supplier ledger', depth: 'outline', summary: 'Supplier invoices.' },
      { route: '/niza-analysis/variance', name: 'Variance dashboard', depth: 'outline', summary: 'Variances.' },
      { route: '/niza-analysis/branch-performance', name: 'Branch performance', depth: 'outline', summary: 'Performance per branch.' },
      { route: '/niza-analysis/data-flow', name: 'Data flow', depth: 'outline', summary: 'How data moves through Analysis.' },
      { route: '/niza-analysis/live-preview', name: 'Live preview', depth: 'outline', summary: 'Preview of processed data.' },
      { route: '/niza-analysis/uploaded-files', name: 'Uploaded files', depth: 'outline', summary: 'Files received.' },
      { route: '/niza-analysis/formulas', name: 'Formulas', depth: 'outline', summary: 'Formulas used.' },
      { route: '/niza-analysis/settings', name: 'Analysis settings', depth: 'outline', summary: 'Settings.' },
    ] },
  { id: 'access', name: 'Sign-in & AI assistant', app: 'hr', icon: 'KeyRound', tagline: 'Login, password reset, certificates and Niza AI', related: ['settings'],
    screens: [
      {
        route: '/login', name: 'Login', depth: 'deep', summary: 'Email and password sign-in.',
        features: [
          f('login-remember', 'Remember me', 'toggle', 'Remembers the email only (never the password).', { source: 'src/pages/Login.tsx', status: 'verified' }),
          f('login-forgot', 'Forgot password?', 'navigation', 'Opens the reset page.', { source: 'src/pages/Login.tsx', status: 'verified' }),
          f('login-2fa', '2-step verification', 'security', 'When system 2-step is on, a 6-digit code is emailed after the password.', { source: 'src/pages/Login.tsx', status: 'verified' }),
        ],
      },
      { route: '/reset-password', name: 'Reset password', depth: 'outline', summary: 'Set a new password from the reset link.' },
      { route: '/verify-certificate/:token', name: 'Verify certificate', depth: 'outline', summary: 'Public check that a certificate is genuine.' },
    ] },
];

/** All roles that exist in the code, for "who can use it" chips. */
export const ROLE_LABEL = { super_admin: 'Super Admin', hr: 'HR', manager: 'Store account', employee: 'Employee' } as const;
export const _keep = { ALL, ADMINS };
