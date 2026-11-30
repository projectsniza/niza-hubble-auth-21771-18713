/**
 * App Workflows – data model.
 *
 * Everything shown on the App Workflows page is plain data in ./data. The page only renders it.
 * Hierarchy: Role → Module → (Submodule) → Screen → Feature → Interaction → Outcome.
 *
 * Every entry should point at the code it was read from (`source`) so it can be re-checked.
 * Anything that could not be confirmed in code is marked with `status: 'unverified'` or
 * `status: 'incomplete'` and the page shows that clearly.
 */

/** The four base roles stored in user_roles. "Store account" in the UI is the `manager` role. */
export type BaseRole = 'super_admin' | 'hr' | 'manager' | 'employee';

/** Personas offered by the role switcher. HR is split by hr_access_level (data scope only). */
export type PersonaId = 'super_admin' | 'hr_full' | 'hr_organization' | 'hr_branch' | 'manager' | 'employee' | 'custom';

/** Apps reachable from the Applications switcher (AppsDialog). */
export type AppId = 'hr' | 'safe' | 'finance' | 'templates' | 'elearning' | 'analysis' | 'fuel';

/** Keys of custom_roles.app_access. */
export type AppAccessKey = 'niza_safe' | 'niza_finance' | 'niza_templates' | 'niza_elearning' | 'niza_fuel';

export type FeatureKind =
  | 'button' | 'tab' | 'filter' | 'search' | 'sort' | 'form' | 'field' | 'validation' | 'toggle' | 'dropdown'
  | 'dialog' | 'menu' | 'export' | 'import' | 'status' | 'notification' | 'automation' | 'calculation'
  | 'setting' | 'permission' | 'navigation' | 'pagination' | 'chart' | 'security' | 'tooltip' | 'upload';

/** verified = read in code; partial = UI confirmed but some behaviour not traced; unverified = not confirmed; incomplete = code says not finished. */
export type VerificationStatus = 'verified' | 'partial' | 'unverified' | 'incomplete';

export interface Feature {
  id: string;
  name: string;
  kind: FeatureKind;
  /** What it does. */
  what: string;
  /** How to use it (the interaction). */
  how?: string;
  /** What happens afterwards (the outcome). */
  outcome?: string;
  /** Roles that can use it. Defaults to every role that can open the screen. */
  roles?: BaseRole[];
  /** Options a dropdown / toggle / select offers. */
  options?: string[];
  /** Validation messages, limits and other restrictions. */
  restrictions?: string[];
  /** Other modules, settings or functions it depends on. */
  dependsOn?: string[];
  /** File(s) it was read from. */
  source?: string;
  status?: VerificationStatus;
}

export interface Screen {
  id: string;
  name: string;
  /** Route in src/App.tsx. Dialog-only screens use the parent route. */
  route: string;
  summary: string;
  /** Optional sub-grouping inside a module (the "Submodule" level). */
  submodule?: string;
  /** Roles that can open the screen when they have no custom role. */
  roles: BaseRole[];
  /** Custom-role permission key from src/lib/permissions.ts (PATH_PERMISSION), if any. */
  permissionKey?: string;
  /** How the screen differs per role. */
  roleViews?: Partial<Record<BaseRole, string>>;
  tabs?: string[];
  features: Feature[];
  /** Supabase tables / RPCs read or written by the screen (from the code). */
  data?: string[];
  /** Supabase edge functions it calls. */
  functions?: string[];
  source: string[];
  /** id of a UI mock-up in data/mockups.ts. */
  mockupId?: string;
  /** How deeply this screen is documented so far. */
  depth: 'deep' | 'standard' | 'outline';
  status?: VerificationStatus;
}

export interface Module {
  id: string;
  name: string;
  app: AppId;
  /** lucide icon name, resolved in components/icons.ts */
  icon: string;
  tagline: string;
  /** Sidebar label(s) the module appears under. */
  menuLabel?: string;
  screens: Screen[];
  /** ids of related modules (drawn on the app map). */
  related?: string[];
}

export interface AppDef {
  id: AppId;
  name: string;
  icon: string;
  route: string;
  tagline: string;
  /** Plain-language access rule, read from AppRouteGuard / AppsDialog / the app shell. */
  access: string;
  accessKey?: AppAccessKey;
  /** CSS hue for the app colour accents. */
  hue: number;
  source: string;
}

export interface Persona {
  id: PersonaId;
  name: string;
  baseRole: BaseRole;
  short: string;
  icon: string;
  scope: string;
  howAssigned: string;
  responsibilities: string[];
  /** Sidebar labels in order (from DashboardSidebar.getMenuItems). */
  sidebar: string[];
  notes?: string[];
}

export type LaneId = 'super_admin' | 'hr' | 'manager' | 'employee' | 'system' | 'external';

export interface WorkflowStep {
  id: string;
  lane: LaneId;
  title: string;
  detail: string;
  /** Column (time order). Steps in the same column happen in parallel. */
  col: number;
  outcome?: string;
  /** module id / screen id the step happens on. */
  moduleId?: string;
  screenId?: string;
  kind?: 'action' | 'decision' | 'automation' | 'notification' | 'end';
  status?: VerificationStatus;
}

export interface Workflow {
  id: string;
  title: string;
  icon: string;
  summary: string;
  lanes: LaneId[];
  steps: WorkflowStep[];
  /** step id pairs [from, to, label?] */
  links: [string, string, string?][];
  source: string[];
}

export interface Hotspot {
  n: number;
  /** position in % of the mock-up frame */
  x: number;
  y: number;
  title: string;
  body: string;
  roles?: BaseRole[];
}

export interface MockupDef {
  id: string;
  title: string;
  route: string;
  moduleId: string;
  screenId: string;
  caption: string;
  hotspots: Hotspot[];
}
