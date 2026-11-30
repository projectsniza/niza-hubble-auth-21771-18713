import {
  BarChart3, Building2, Calendar, ClipboardList, Crown, DollarSign, FileText, Fuel, GraduationCap, Home, KeyRound,
  LayoutDashboard, LineChart, MailWarning, MapPin, MessageSquare, Palette, PoundSterling, Settings, ShieldCheck,
  SlidersHorizontal, Store, TrendingUp, User, UserCog, UserMinus, Users, Circle, type LucideIcon,
} from 'lucide-react';
import { canOpenPathForRole } from '@/lib/permissions';
import type { BaseRole } from './types';
import { INVENTORY, type ScreenInventory } from './data/inventory';
import { MODULES } from './data/modules';

const ICONS: Record<string, LucideIcon> = {
  BarChart3, Building2, Calendar, ClipboardList, Crown, DollarSign, FileText, Fuel, GraduationCap, Home, KeyRound,
  LayoutDashboard, LineChart, MailWarning, MapPin, MessageSquare, Palette, PoundSterling, Settings, ShieldCheck,
  SlidersHorizontal, Store, TrendingUp, User, UserCog, UserMinus, Users,
};
export const iconFor = (name?: string): LucideIcon => (name && ICONS[name]) || Circle;

export const BASE_ROLES: BaseRole[] = ['super_admin', 'hr', 'manager', 'employee'];

/** App-level rules for roles WITHOUT a custom role (custom roles follow their app toggles). */
const APP_ROLES: Array<[string, BaseRole[]]> = [
  ['/niza-fuel/data', ['super_admin']],
  ['/niza-fuel', ['super_admin']],
  ['/niza-safe', ['super_admin', 'hr']],
  ['/niza-finance', ['super_admin', 'hr']],
  ['/niza-templates', ['super_admin', 'hr']],
  ['/niza-analysis', ['super_admin', 'hr']],
  ['/niza-elearning', ['super_admin', 'hr', 'manager', 'employee']],
];

/** Who can open a route, using the app's own route guard (src/lib/permissions.ts) for dashboard pages. */
export function rolesForRoute(route: string): BaseRole[] {
  if (route === '/login' || route === '/reset-password' || route.startsWith('/verify-certificate')) return [...BASE_ROLES];
  const app = APP_ROLES.find(([p]) => route === p || route.startsWith(p + '/'));
  if (app) return app[1];
  const path = route.replace(/:\w+/g, 'x');
  return BASE_ROLES.filter((r) => canOpenPathForRole(path, r, false, () => false));
}

export const EMPTY_INV: ScreenInventory = {
  entry: '', files: [], tabs: [], buttons: [], dialogs: [], fields: [], placeholders: [], options: [], menu: [], toasts: [], badges: [], tables: [], rpcs: [], functions: [],
};
export const inventoryFor = (route: string): ScreenInventory => INVENTORY[route] || EMPTY_INV;

export const CONTROL_GROUPS: Array<{ key: keyof ScreenInventory; label: string }> = [
  { key: 'tabs', label: 'Tabs' },
  { key: 'buttons', label: 'Buttons & icon buttons' },
  { key: 'dialogs', label: 'Pop-ups & dialogs' },
  { key: 'fields', label: 'Form fields & labels' },
  { key: 'options', label: 'Dropdown options' },
  { key: 'menu', label: 'Menu items' },
  { key: 'placeholders', label: 'Input hints' },
  { key: 'badges', label: 'Status badges' },
  { key: 'toasts', label: 'Messages shown' },
];

export const controlCount = (inv: ScreenInventory) =>
  CONTROL_GROUPS.reduce((n, g) => n + (inv[g.key] as string[]).length, 0);

export const moduleControlCount = (moduleId: string) => {
  const m = MODULES.find((x) => x.id === moduleId);
  return m ? m.screens.reduce((n, s) => n + controlCount(inventoryFor(s.route)), 0) : 0;
};

export const moduleRoles = (moduleId: string): BaseRole[] => {
  const m = MODULES.find((x) => x.id === moduleId);
  if (!m) return [];
  const set = new Set<BaseRole>();
  m.screens.forEach((s) => rolesForRoute(s.route).forEach((r) => set.add(r)));
  return BASE_ROLES.filter((r) => set.has(r));
};

export const APP_HUE: Record<string, number> = { hr: 160, safe: 24, finance: 210, templates: 280, elearning: 42, analysis: 190, fuel: 140 };
