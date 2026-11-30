import type { AppDef, Persona } from '../types';

/**
 * Roles as the code defines them.
 * Sidebars: src/components/dashboard/DashboardSidebar.tsx (getMenuItems)
 * Route guard: src/lib/permissions.ts (canOpenPathForRole) used by src/pages/Dashboard.tsx
 * Scope: src/contexts/AuthContext.tsx (effective hr_access_level / custom role scope) + database RLS
 */

const HR_SIDEBAR = [
  'Home', 'Overview', 'Messages', 'Reminders', 'Employee Hub', 'Documents', 'Submit Documents', 'Drive-Offs', 'Lottery',
  'Daily Reports', 'Sales Analysis', 'Maintenance', 'Training', 'Holiday Diary', 'Scheduling', 'Clock-ins',
  'Events & News', 'Payroll', 'Performance', 'Customer Accounts', 'UK Compliance', 'Settings',
];

const HR_RESPONSIBILITIES = [
  'Run onboarding: add employees, collect forms and documents, submit contracts for Super Admin approval',
  'Approve or reject leave requests and manage leave types and mandatory leave',
  'Keep the Documents library, follow-ups and staff document checklist up to date',
  'Review timesheets, holiday balances, payroll and performance across their scope',
  'Manage users below Super Admin, departments and message settings',
];

export const PERSONAS: Persona[] = [
  {
    id: 'super_admin',
    name: 'Super Admin',
    baseRole: 'super_admin',
    short: 'Head office owner of the whole platform',
    icon: 'Crown',
    scope: 'All organisations and all branches. Every page, every app, every setting.',
    howAssigned: 'Settings → Users → Assign Role "Super Admin" (only a Super Admin can do this).',
    responsibilities: [
      'Approve and sign employment contracts; edit or reopen approved contracts',
      'Own security: system-wide 2FA, Timesheets & Rota passcodes, Documents password rule',
      'Create custom roles: base role, scope, page permissions and app access',
      'Unlock locked payroll months, set weekly hour targets and rota settings',
      'Only role that can delete documents, edit profile name / email and see Visualization',
      'Approve customer-account payment requests; manage Niza Fuel data refresh',
    ],
    sidebar: [
      'Home', 'Overview', 'Visualization', 'Messages', 'Reminders', 'Employee Hub', 'Documents', 'Drive-Offs', 'Lottery',
      'Daily Reports', 'Sales Analysis', 'Maintenance', 'Training', 'Holiday Diary', 'Scheduling', 'Clock-ins',
      'Events & News', 'Payroll', 'Performance', 'Customer Accounts', 'UK Compliance', 'App Workflows', 'Settings',
    ],
    notes: ['canOpenPathForRole returns true for every path when the role is super_admin.'],
  },
  {
    id: 'hr_full',
    name: 'HR · Full access',
    baseRole: 'hr',
    short: 'HR admin for every organisation',
    icon: 'ShieldCheck',
    scope: 'hr_access_level = full: data from all organisations and branches (enforced by RLS).',
    howAssigned: 'Settings → Users → Assign Role "HR Admin", HR Access Level "Full Access (All Organizations)".',
    responsibilities: HR_RESPONSIBILITIES,
    sidebar: HR_SIDEBAR,
    notes: [
      'HR without a custom role can open every dashboard page except Visualization.',
      'Niza Fuel is NOT automatic for HR: it needs a custom role with Niza Fuel switched on.',
    ],
  },
  {
    id: 'hr_organization',
    name: 'HR · Organisation',
    baseRole: 'hr',
    short: 'HR admin for one organisation',
    icon: 'Building2',
    scope: 'hr_access_level = organization: only their organisation\'s branches and staff.',
    howAssigned: 'Settings → Users → HR Admin with HR Access Level "Organization Only" and an organisation.',
    responsibilities: HR_RESPONSIBILITIES,
    sidebar: HR_SIDEBAR,
    notes: ['Same pages as full HR; the database limits the rows they see.'],
  },
  {
    id: 'hr_branch',
    name: 'HR · Branch',
    baseRole: 'hr',
    short: 'HR admin for one branch',
    icon: 'Store',
    scope: 'hr_access_level = branch: only their branch.',
    howAssigned: 'Settings → Users → HR Admin with HR Access Level "Branch Only", organisation and branch.',
    responsibilities: HR_RESPONSIBILITIES,
    sidebar: HR_SIDEBAR,
    notes: ['Same pages as full HR; the database limits the rows they see.'],
  },
  {
    id: 'manager',
    name: 'Store account',
    baseRole: 'manager',
    short: 'A shop\'s shared login (role "manager")',
    icon: 'Store',
    scope: 'Their own store (branch). A custom role can give several branches.',
    howAssigned: 'Settings → Users → Assign Role "Store Account", or a custom role with base role Store Account (exactly one branch).',
    responsibilities: [
      'Submit daily reports, invoices and the daily sales files',
      'Fill in weekly timesheets and rota (behind the passcode lock when it is on) and lock the month',
      'Record drive-offs, lottery stock and maintenance tickets',
      'Submit employee documents for HR approval',
      'Start onboarding for new staff (contracts still need Super Admin approval)',
    ],
    sidebar: [
      'Home', 'Overview', 'Messages', 'Reminders', 'Employee Hub', 'Submit Documents', 'Drive-Offs', 'Lottery',
      'Daily Reports', 'Daily Sales Upload', 'Sales Analysis', 'Maintenance', 'Safety', 'Templates', 'Scheduling',
      'Clock-ins', 'Holiday Diary', 'Events & News', 'Training', 'Performance', 'Customer Accounts', 'Settings',
    ],
    notes: [
      'Cannot open the full Documents library, Payroll or UK Compliance by URL (canOpenPathForRole).',
      'Niza Templates and Niza Finance are permanently blocked for store accounts (AppRouteGuard).',
    ],
  },
  {
    id: 'employee',
    name: 'Employee',
    baseRole: 'employee',
    short: 'A member of staff using self-service',
    icon: 'User',
    scope: 'Only their own records.',
    howAssigned: 'Activated from Employee Hub → Pending Accounts or Settings → Users → Pending (Create Account).',
    responsibilities: [
      'Clock in and out at their store (GPS geofence)',
      'See their schedule, request leave, view payslips and documents',
      'Complete safety tasks and training, read events and news',
    ],
    sidebar: [
      'My Dashboard', 'My Profile', 'Reminders', 'Clock In/Out', 'My Schedule', 'Holiday Diary', 'Safety', 'Pay Slips',
      'Training', 'E-Learning', 'Events & News', 'Performance', 'Settings',
    ],
    notes: ['Home shows the Employee Dashboard (shifts, quick clock-in, quick actions) instead of the module grid.'],
  },
  {
    id: 'custom',
    name: 'Custom role',
    baseRole: 'manager',
    short: 'A Super Admin–built role on top of a base role',
    icon: 'SlidersHorizontal',
    scope: 'Organisation and/or branches chosen on the role; overrides the profile scope (AuthContext).',
    howAssigned: 'Settings → Custom Roles → Create Role (Super Admin only). Creates or links a login.',
    responsibilities: [
      'Whatever the Super Admin switches on: one toggle per page (permission key) plus app access',
      'Base role Store Account must have exactly one branch',
    ],
    sidebar: [],
    notes: [
      'Sidebar, Home grid and route guard all use the same PATH_PERMISSION table, so they never disagree.',
      'Use the simulator on this page to see exactly which pages a combination opens.',
    ],
  },
];

export const APPS: AppDef[] = [
  {
    id: 'hr', name: 'Niza HR', icon: 'LayoutDashboard', route: '/dashboard', hue: 162,
    tagline: 'People, rota, documents and daily store operations',
    access: 'Every signed-in user. Pages inside are filtered per role / custom role.',
    source: 'src/pages/Dashboard.tsx',
  },
  {
    id: 'safe', name: 'Niza Safe', icon: 'ShieldCheck', route: '/niza-safe', hue: 24, accessKey: 'niza_safe',
    tagline: 'Health & safety: risk, incidents, safety documents, tasks',
    access: 'Super Admin; HR without a custom role; any custom role with Niza Safe on.',
    source: 'src/pages/NizaSafe.tsx + src/components/shared/AppRouteGuard.tsx',
  },
  {
    id: 'finance', name: 'Niza Finance', icon: 'PoundSterling', route: '/niza-finance', hue: 210, accessKey: 'niza_finance',
    tagline: 'Profit & loss calculator and saved reports',
    access: 'Super Admin; HR without a custom role; custom role with Niza Finance on. Never store accounts.',
    source: 'src/pages/NizaFinance.tsx + AppRouteGuard',
  },
  {
    id: 'templates', name: 'Niza Templates', icon: 'Palette', route: '/niza-templates', hue: 280, accessKey: 'niza_templates',
    tagline: 'ID cards, business cards, invoices, letterheads, gift cards',
    access: 'Super Admin; HR without a custom role; custom role with Niza Templates on. Never store accounts.',
    source: 'src/pages/NizaTemplates.tsx + AppRouteGuard',
  },
  {
    id: 'elearning', name: 'Niza E-Learning', icon: 'GraduationCap', route: '/niza-elearning', hue: 45, accessKey: 'niza_elearning',
    tagline: 'Courses, assignments, assessments and certificates',
    access: 'Super Admin, HR, every employee and every store account; other custom roles need E-Learning on.',
    source: 'src/pages/NizaELearning.tsx + AppRouteGuard',
  },
  {
    id: 'analysis', name: 'Niza Analysis', icon: 'LineChart', route: '/niza-analysis', hue: 190,
    tagline: 'Daily till data refined for Xero, variances and supplier invoices',
    access: 'Super Admin and HR only (checked by role in the app shell).',
    source: 'src/pages/NizaAnalysis.tsx',
  },
  {
    id: 'fuel', name: 'Niza Fuel', icon: 'Fuel', route: '/niza-fuel', hue: 140, accessKey: 'niza_fuel',
    tagline: 'UK fuel prices, saved locations and live charts',
    access: 'Super Admin; anyone else only when their custom role has Niza Fuel switched on (not automatic for HR).',
    source: 'src/pages/NizaFuel.tsx + src/hooks/useCustomRoleAccess.ts',
  },
];

/** Custom-role page toggles, exactly as CustomRolesManagement.tsx defines them. */
export const CUSTOM_ROLE_FEATURES: Record<'manager' | 'hr' | 'employee', { key: string; label: string }[]> = {
  manager: [
    { key: 'overview', label: 'Overview Dashboard' }, { key: 'employee_management', label: 'Employee Management' },
    { key: 'scheduling', label: 'Scheduling' }, { key: 'attendance', label: 'Attendance' },
    { key: 'documents', label: 'Documents' }, { key: 'daily_reports', label: 'Daily Reports' },
    { key: 'training', label: 'Training' }, { key: 'maintenance', label: 'Maintenance' },
    { key: 'drive_offs', label: 'Drive-Offs' }, { key: 'lottery', label: 'Lottery' },
    { key: 'events', label: 'Events & News' }, { key: 'messages', label: 'Messages' },
    { key: 'clock_ins', label: 'Clock-ins' }, { key: 'performance', label: 'Performance' },
    { key: 'templates', label: 'Templates' }, { key: 'customer_accounts', label: 'Customer Accounts' },
    { key: 'daily_summary', label: 'Sales Analysis' }, { key: 'reminders', label: 'Reminders' },
    { key: 'safety', label: 'Safety' }, { key: 'settings', label: 'Settings (own account)' },
  ],
  hr: [],
  employee: [
    { key: 'clock_ins', label: 'Clock In/Out' }, { key: 'scheduling', label: 'My Schedule' },
    { key: 'attendance', label: 'Holiday Diary' }, { key: 'payroll', label: 'Pay Slips' },
    { key: 'reminders', label: 'Reminders' }, { key: 'safety', label: 'Safety' }, { key: 'training', label: 'Training' },
    { key: 'events', label: 'Events & News' }, { key: 'performance', label: 'Performance' },
    { key: 'messages', label: 'Messages' }, { key: 'documents', label: 'Submit Documents' },
    { key: 'settings', label: 'Settings (own account)' },
  ],
};
CUSTOM_ROLE_FEATURES.hr = [
  ...CUSTOM_ROLE_FEATURES.manager,
  { key: 'payroll', label: 'Payroll' }, { key: 'uk_compliance', label: 'UK Compliance' }, { key: 'onboarding', label: 'Onboarding' },
];

/** App-access toggles on a custom role (CustomRoleForm.tsx). Finance and Templates are hidden for base role Store Account. */
export const CUSTOM_ROLE_APPS: { key: 'niza_safe' | 'niza_finance' | 'niza_templates' | 'niza_elearning' | 'niza_fuel'; label: string; desc: string; hiddenForManager?: boolean }[] = [
  { key: 'niza_safe', label: 'Niza Safe', desc: 'Health & Safety management' },
  { key: 'niza_finance', label: 'Niza Finance', desc: 'Profit & Loss Calculator', hiddenForManager: true },
  { key: 'niza_templates', label: 'Niza Templates', desc: 'Templates & Brand Assets', hiddenForManager: true },
  { key: 'niza_elearning', label: 'Niza E-Learning', desc: 'Training courses & certifications' },
  { key: 'niza_fuel', label: 'Niza Fuel', desc: 'UK fuel prices, saved locations & live charts' },
];

/** Dashboard sidebar entries: label → path (from DashboardSidebar.tsx). Used by the custom-role simulator. */
export const SIDEBAR_PATHS: Record<string, string> = {
  'Home': '/dashboard', 'My Dashboard': '/dashboard', 'Overview': '/dashboard/overview', 'Visualization': '/dashboard/visualization',
  'Messages': '/dashboard/messages', 'Reminders': '/dashboard/reminders', 'Employee Hub': '/dashboard/employees',
  'Documents': '/dashboard/documents', 'Submit Documents': '/dashboard/documents/submit', 'Drive-Offs': '/dashboard/drive-offs',
  'Lottery': '/dashboard/lottery', 'Daily Reports': '/dashboard/daily-reports', 'Daily Sales Upload': '/dashboard/daily-sales-upload',
  'Sales Analysis': '/dashboard/daily-summary', 'Maintenance': '/dashboard/maintenance', 'Training': '/dashboard/elearning',
  'Holiday Diary': '/dashboard/attendance', 'Scheduling': '/dashboard/scheduling', 'My Schedule': '/dashboard/scheduling',
  'Clock-ins': '/dashboard/clock-ins', 'Clock In/Out': '/dashboard/clock-ins', 'Events & News': '/dashboard/events',
  'Payroll': '/dashboard/payroll', 'Pay Slips': '/dashboard/payroll', 'Performance': '/dashboard/performance',
  'Customer Accounts': '/dashboard/customer-accounts', 'UK Compliance': '/dashboard/uk-compliance', 'Settings': '/dashboard/settings',
  'Safety': '/dashboard/safety-tasks', 'Templates': '/dashboard/store-templates', 'My Profile': '/dashboard/my-profile',
  'E-Learning': '/niza-elearning', 'App Workflows': '/dashboard/app-workflows',
};
