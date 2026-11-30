import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ChevronDown, ChevronLeft, ChevronRight, Eye, Download, Trash2, Lock, Pin, Play, Pause, ZoomIn, ZoomOut,
  CheckCircle2, CircleDashed, HelpCircle, AlertTriangle, KeyRound, ShieldCheck, Mail,
} from 'lucide-react';
import { canOpenPath } from '@/lib/permissions';
import { levelStats, priceLevel } from '@/lib/fuelLevels';
import { PriceTag } from '@/components/niza-fuel/StationResults';
import type { BaseRole, Feature, VerificationStatus, Workflow } from './types';
import { APPS, CUSTOM_ROLE_APPS, CUSTOM_ROLE_FEATURES, PERSONAS, SIDEBAR_PATHS } from './data/roles';
import { MODULES } from './data/modules';
import { LANE_LABEL } from './data/workflows';
import { APP_HUE, iconFor, moduleRoles } from './lib';

export const ROLE_LABEL: Record<BaseRole, string> = { super_admin: 'Super Admin', hr: 'HR', manager: 'Store account', employee: 'Employee' };
const ROLE_TONE: Record<BaseRole, string> = {
  super_admin: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200',
  hr: 'bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/40 dark:text-sky-200',
  manager: 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-200',
  employee: 'bg-violet-100 text-violet-900 border-violet-300 dark:bg-violet-950/40 dark:text-violet-200',
};

export function RoleChips({ roles, size = 'sm' }: { roles: BaseRole[]; size?: 'sm' | 'xs' }) {
  if (!roles.length) return <span className="text-xs text-muted-foreground">Custom roles only</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {roles.map((r) => (
        <span key={r} className={`rounded-full border px-2 ${size === 'xs' ? 'py-0 text-[10px]' : 'py-0.5 text-[11px]'} font-semibold ${ROLE_TONE[r]}`}>{ROLE_LABEL[r]}</span>
      ))}
    </div>
  );
}

const STATUS: Record<VerificationStatus, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  verified: { label: 'Checked in code', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300', icon: CheckCircle2 },
  partial: { label: 'Partly checked', cls: 'text-sky-700 bg-sky-50 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300', icon: CircleDashed },
  unverified: { label: 'Not confirmed', cls: 'text-amber-800 bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:text-amber-200', icon: HelpCircle },
  incomplete: { label: 'Incomplete in app', cls: 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300', icon: AlertTriangle },
};
export function StatusPill({ status = 'unverified' }: { status?: VerificationStatus }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${s.cls}`}><Icon className="h-3 w-3" />{s.label}</span>;
}

// ------------------------------------------------------------------ feature card (expandable)
export function FeatureCard({ feature }: { feature: Feature }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`rounded-2xl border bg-card transition-all duration-300 ${open ? 'shadow-md ring-1 ring-primary/20' : 'hover:-translate-y-0.5 hover:shadow-sm'}`}>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-start gap-3 p-4 text-left" aria-expanded={open}>
        <span className="mt-0.5 rounded-lg bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">{feature.kind}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{feature.name}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{feature.what}</span>
        </span>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t px-4 pb-4 pt-3 text-sm animate-in fade-in slide-in-from-top-1">
          {feature.how && <Row label="How">{feature.how}</Row>}
          {feature.outcome && <Row label="Result">{feature.outcome}</Row>}
          {feature.options?.length ? <Row label="Options"><div className="flex flex-wrap gap-1.5">{feature.options.map((o) => <Badge key={o} variant="secondary" className="font-normal">{o}</Badge>)}</div></Row> : null}
          {feature.restrictions?.length ? <Row label="Limits"><ul className="list-disc space-y-0.5 pl-4">{feature.restrictions.map((r) => <li key={r}>{r}</li>)}</ul></Row> : null}
          {feature.dependsOn?.length ? <Row label="Depends on"><div className="flex flex-wrap gap-1.5">{feature.dependsOn.map((d) => <Badge key={d} variant="outline" className="font-normal">{d}</Badge>)}</div></Row> : null}
          {feature.roles && <Row label="Who"><RoleChips roles={feature.roles} /></Row>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <StatusPill status={feature.status} />
            {feature.source && <code className="truncate rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{feature.source}</code>}
          </div>
        </div>
      )}
    </div>
  );
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[96px_1fr] sm:gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ app map
export function AppMap({ role, onOpen, active }: { role: BaseRole | null; onOpen: (moduleId: string) => void; active?: string | null }) {
  const W = 960, H = 620, cx = W / 2, cy = H / 2;
  const layout = useMemo(() => {
    const apps = APPS.map((a, i) => {
      const ang = (i / APPS.length) * Math.PI * 2 - Math.PI / 2;
      return { ...a, x: cx + Math.cos(ang) * 150, y: cy + Math.sin(ang) * 120 };
    });
    const mods = MODULES.map((m, i) => {
      const ang = (i / MODULES.length) * Math.PI * 2 - Math.PI / 2;
      return { ...m, x: cx + Math.cos(ang) * 400, y: cy + Math.sin(ang) * 265 };
    });
    return { apps, mods };
  }, [cx, cy]);
  const pos = Object.fromEntries(layout.mods.map((m) => [m.id, m]));
  const appPos = Object.fromEntries(layout.apps.map((a) => [a.id, a]));
  const allowed = (id: string) => !role || moduleRoles(id).includes(role);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="img" aria-label="Map of apps and modules">
      <defs>
        <radialGradient id="awHub" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="hsl(160 84% 39%)" stopOpacity="0.35" /><stop offset="1" stopColor="hsl(160 84% 39%)" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={230} fill="url(#awHub)" />
      {/* module ↔ module relations */}
      {layout.mods.flatMap((m) => (m.related || []).filter((r) => pos[r] && m.id < r).map((r) => (
        <path key={`${m.id}-${r}`} d={`M${m.x},${m.y} Q${cx},${cy} ${pos[r].x},${pos[r].y}`} fill="none" stroke="hsl(var(--muted-foreground))" strokeOpacity={active && (active === m.id || active === r) ? 0.7 : 0.12} strokeDasharray="4 5" strokeWidth={active && (active === m.id || active === r) ? 2 : 1} />
      )))}
      {/* app → module */}
      {layout.mods.map((m) => (
        <line key={`l-${m.id}`} x1={appPos[m.app].x} y1={appPos[m.app].y} x2={m.x} y2={m.y} stroke={`hsl(${APP_HUE[m.app]} 70% 40%)`} strokeOpacity={allowed(m.id) ? 0.28 : 0.06} strokeWidth={1.5} />
      ))}
      {/* hub */}
      <circle cx={cx} cy={cy} r={44} fill="hsl(var(--card))" stroke="hsl(160 84% 30%)" strokeWidth={2} />
      <text x={cx} y={cy - 2} textAnchor="middle" className="fill-foreground" fontSize="13" fontWeight={700}>Niza Cloud</text>
      <text x={cx} y={cy + 14} textAnchor="middle" className="fill-muted-foreground" fontSize="10">7 apps</text>
      {layout.apps.map((a) => (
        <g key={a.id}>
          <line x1={cx} y1={cy} x2={a.x} y2={a.y} stroke={`hsl(${APP_HUE[a.id]} 70% 40%)`} strokeOpacity={0.35} strokeWidth={2} />
          <circle cx={a.x} cy={a.y} r={26} fill={`hsl(${APP_HUE[a.id]} 75% 94%)`} stroke={`hsl(${APP_HUE[a.id]} 70% 38%)`} strokeWidth={1.5} />
          <text x={a.x} y={a.y + 4} textAnchor="middle" fontSize="9.5" fontWeight={700} fill={`hsl(${APP_HUE[a.id]} 70% 25%)`}>{a.name.replace('Niza ', '')}</text>
        </g>
      ))}
      {layout.mods.map((m) => {
        const on = allowed(m.id);
        const sel = active === m.id;
        return (
          <g key={m.id} onClick={() => onOpen(m.id)} className="cursor-pointer" opacity={on ? 1 : 0.35}>
            <rect x={m.x - 70} y={m.y - 17} width={140} height={34} rx={17} fill={sel ? `hsl(${APP_HUE[m.app]} 70% 38%)` : 'hsl(var(--card))'} stroke={`hsl(${APP_HUE[m.app]} 70% 38%)`} strokeWidth={sel ? 2 : 1.2} />
            <text x={m.x} y={m.y + 4} textAnchor="middle" fontSize="11" fontWeight={600} fill={sel ? 'white' : 'hsl(var(--foreground))'}>{m.name.length > 22 ? m.name.slice(0, 21) + '…' : m.name}</text>
            <title>{`${m.name}: ${m.tagline}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

// ------------------------------------------------------------------ swimlane
export function Swimlane({ wf, activeStep, onStep }: { wf: Workflow; activeStep: string | null; onStep: (id: string) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [paths, setPaths] = useState<{ d: string; label?: string; x: number; y: number; hot: boolean }[]>([]);
  const cols = Math.max(...wf.steps.map((s) => s.col)) + 1;

  useLayoutEffect(() => {
    const draw = () => {
      const box = wrap.current?.getBoundingClientRect();
      if (!box) return;
      setPaths(wf.links.flatMap(([a, b, label]) => {
        const ea = refs.current[a]?.getBoundingClientRect();
        const eb = refs.current[b]?.getBoundingClientRect();
        if (!ea || !eb) return [];
        const x1 = ea.right - box.left, y1 = ea.top + ea.height / 2 - box.top;
        const x2 = eb.left - box.left, y2 = eb.top + eb.height / 2 - box.top;
        const mx = (x1 + x2) / 2;
        return [{ d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2 - 6},${y2}`, label, x: mx, y: (y1 + y2) / 2, hot: activeStep === a || activeStep === b }];
      }));
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [wf, activeStep]);

  const kindTone: Record<string, string> = {
    action: 'border-primary/40', decision: 'border-amber-400 border-dashed', automation: 'border-sky-400', notification: 'border-violet-400', end: 'border-emerald-500',
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div ref={wrap} className="relative min-w-[760px]">
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs><marker id="awArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="hsl(var(--primary))" /></marker></defs>
          {paths.map((p, i) => (
            <g key={i}>
              <path d={p.d} fill="none" stroke="hsl(var(--primary))" strokeOpacity={p.hot ? 0.9 : 0.35} strokeWidth={p.hot ? 2.2 : 1.4} markerEnd="url(#awArrow)" />
              {p.label && <text x={p.x} y={p.y - 6} textAnchor="middle" fontSize="10" className="fill-muted-foreground">{p.label}</text>}
            </g>
          ))}
        </svg>
        {wf.lanes.map((lane) => (
          <div key={lane} className="grid items-stretch border-b last:border-b-0" style={{ gridTemplateColumns: `130px repeat(${cols}, minmax(150px, 1fr))` }}>
            <div className="flex items-center border-r bg-muted/40 px-3 py-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{LANE_LABEL[lane]}</div>
            {Array.from({ length: cols }, (_, c) => (
              <div key={c} className="flex flex-col justify-center gap-2 px-4 py-3">
                {wf.steps.filter((s) => s.lane === lane && s.col === c).map((s) => (
                  <button
                    key={s.id}
                    ref={(el) => (refs.current[s.id] = el)}
                    type="button"
                    onClick={() => onStep(s.id)}
                    className={`relative z-10 rounded-xl border-2 bg-card px-3 py-2 text-left text-xs shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${kindTone[s.kind || 'action']} ${activeStep === s.id ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                  >
                    <span className="block font-semibold leading-snug">{s.title}</span>
                    <span className="mt-0.5 block text-[10px] uppercase tracking-wide text-muted-foreground">{s.kind}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function useWalkthrough(wf: Workflow, setStep: (id: string) => void) {
  const order = useMemo(() => [...wf.steps].sort((a, b) => a.col - b.col || wf.lanes.indexOf(a.lane) - wf.lanes.indexOf(b.lane)).map((s) => s.id), [wf]);
  const [playing, setPlaying] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => { setI(0); setPlaying(false); setStep(order[0]); }, [wf.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      const n = i + 1;
      if (n >= order.length) { setPlaying(false); return; }
      setI(n); setStep(order[n]);
    }, 2200);
    return () => clearTimeout(t);
  }, [playing, i, order, setStep]);
  const go = (n: number) => { const k = Math.max(0, Math.min(order.length - 1, n)); setI(k); setStep(order[k]); };
  return {
    index: i, total: order.length, playing,
    toggle: () => { if (i >= order.length - 1) go(0); setPlaying((p) => !p); },
    prev: () => go(i - 1), next: () => go(i + 1), sync: (id: string) => setI(Math.max(0, order.indexOf(id))),
  };
}

// ------------------------------------------------------------------ hotspot mock-ups
interface Spot { n: number; x: number; y: number; title: string; body: string }
const MOCKS: Array<{ id: string; title: string; caption: string; spots: Spot[]; render: () => JSX.Element }> = [
  {
    id: 'dr', title: 'Daily Reports · View Details', caption: 'A report with two attachments',
    spots: [
      { n: 1, x: 78, y: 54, title: 'View', body: 'Opens the file in a new tab. PDFs and images show directly in the browser.' },
      { n: 2, x: 86, y: 54, title: 'Download', body: 'Saves the file to your computer.' },
      { n: 3, x: 94, y: 54, title: 'Delete this file', body: 'Only a Super Admin or the person who submitted the report sees this. Removes this one file after a confirmation; the other files stay.' },
      { n: 4, x: 22, y: 22, title: 'Report details', body: 'Type, who submitted it, organisation, branch and when.' },
    ],
    render: () => (
      <div className="space-y-3 p-5">
        <div className="text-base font-semibold">23.11.2026</div>
        <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground"><span>Type · Report</span><span>Submitted by · Store</span><span>Organisation · Niza</span><span>Branch · Sample store</span></div>
        {['invoice.pdf', 'report.pdf'].map((n) => (
          <div key={n} className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-xs">
            <span>{n}</span>
            <span className="flex gap-3 text-muted-foreground"><Eye className="h-3.5 w-3.5" /><Download className="h-3.5 w-3.5" /><Trash2 className="h-3.5 w-3.5 text-destructive" /></span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'fuel', title: 'Niza Fuel · Saved location', caption: 'Sample data, not live prices',
    spots: [
      { n: 1, x: 6, y: 63, title: 'Pin', body: 'Highlights the station in amber and moves it to the top. Pin as many as you like; saved for your login only.' },
      { n: 2, x: 84, y: 63, title: 'Price level tag', body: 'Cheapest, Low (1p+ under the list average), Average (within 1p) or High (1p+ over).' },
      { n: 3, x: 50, y: 20, title: 'Location details', body: 'Postcode / city, coordinates, radius, fuel, sort order and how many stations are shown.' },
      { n: 4, x: 92, y: 10, title: 'Reload · Edit · Delete', body: 'Reload prices, change the saved settings, or remove the location.' },
    ],
    render: () => (
      <div className="space-y-3 p-5">
        <div className="flex items-center justify-between"><span className="font-semibold">Sample store <Badge variant="secondary" className="ml-1">E10 Unleaded</Badge></span><span className="text-[10px] text-muted-foreground">⟳ ✎ 🗑</span></div>
        <div className="grid grid-cols-3 gap-2 text-[10px] text-muted-foreground">{['Postcode / city', 'Search radius', 'Sorted by'].map((t) => <div key={t} className="rounded-md border px-2 py-1">{t}</div>)}</div>
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-2 py-2 text-xs shadow-[inset_3px_0_0_#f59e0b] dark:bg-amber-950/30">
          <Pin className="h-3.5 w-3.5 fill-current text-amber-600" /><span className="flex-1 font-medium">Sample station · Pinned</span><span className="tabular-nums">158.9p</span><PriceTag level="low" />
        </div>
        <div className="flex items-center gap-2 px-2 text-xs"><Pin className="h-3.5 w-3.5 text-muted-foreground/50" /><span className="flex-1">Another station</span><span className="tabular-nums">157.9p</span><PriceTag level="cheapest" /></div>
      </div>
    ),
  },
  {
    id: 'docs', title: 'Documents · header', caption: 'Counts are examples',
    spots: [
      { n: 1, x: 18, y: 40, title: 'Overdue', body: 'Documents past their expiry or follow-up date. Click to open the company-wide list.' },
      { n: 2, x: 50, y: 40, title: 'Upcoming follow-ups', body: 'Inside the longest follow-up interval set in Document Settings.' },
      { n: 3, x: 82, y: 40, title: 'Total', body: 'All documents you can see (HR: their scope).' },
      { n: 4, x: 30, y: 82, title: 'Tabs', body: 'All Documents, Staff Document Checklist, Overdue, Upcoming, Submissions and Recycle Bin (last two Super Admin only).' },
    ],
    render: () => (
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-3 gap-2">
          {[['2', 'Overdue', 'bg-rose-50'], ['6', 'Upcoming', 'bg-amber-50'], ['57', 'Total', 'bg-emerald-50']].map(([n, l, c]) => (
            <div key={l} className={`rounded-xl border p-3 ${c} dark:bg-muted`}><div className="text-lg font-bold">{n}</div><div className="text-[10px] text-muted-foreground">{l}</div></div>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">{['All Documents', 'Checklist', 'Overdue', 'Upcoming', 'Submissions', 'Recycle Bin'].map((t, i) => <span key={t} className={`rounded-lg border px-2 py-1 ${i === 0 ? 'bg-primary text-primary-foreground' : ''}`}>{t}</span>)}</div>
      </div>
    ),
  },
];

export function HotspotGallery() {
  const [mock, setMock] = useState(MOCKS[0].id);
  const [spot, setSpot] = useState<number | null>(1);
  const [zoom, setZoom] = useState(false);
  const m = MOCKS.find((x) => x.id === mock)!;
  const s = m.spots.find((x) => x.n === spot);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {MOCKS.map((x) => (
            <Button key={x.id} size="sm" variant={x.id === mock ? 'default' : 'outline'} onClick={() => { setMock(x.id); setSpot(1); }}>{x.title}</Button>
          ))}
          <Button size="sm" variant="ghost" className="ml-auto gap-1.5" onClick={() => setZoom(!zoom)}>
            {zoom ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}{zoom ? 'Zoom out' : 'Zoom in'}
          </Button>
        </div>
        <div className="overflow-auto rounded-2xl border bg-muted/30 p-4">
          <div className="relative mx-auto max-w-xl origin-top transition-transform duration-300" style={{ transform: zoom ? 'scale(1.35)' : 'scale(1)', marginBottom: zoom ? '35%' : 0 }}>
            <div className="overflow-hidden rounded-2xl border bg-card shadow-xl">{m.render()}</div>
            {m.spots.map((p) => (
              <button
                key={p.n}
                type="button"
                onClick={() => setSpot(p.n)}
                className={`absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-lg transition-transform hover:scale-110 ${spot === p.n ? 'scale-110 bg-primary ring-4 ring-primary/25' : 'bg-foreground/80'}`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                aria-label={`${p.n}. ${p.title}`}
              >
                {p.n}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{m.caption}. A drawn mock-up of the real screen, with sample data.</p>
      </div>
      <div className="space-y-2">
        {m.spots.map((p) => (
          <button key={p.n} type="button" onClick={() => setSpot(p.n)} className={`flex w-full gap-3 rounded-xl border p-3 text-left text-sm transition-colors ${spot === p.n ? 'border-primary/50 bg-primary/5' : 'hover:bg-muted/50'}`}>
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${spot === p.n ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>{p.n}</span>
            <span><span className="block font-semibold">{p.title}</span>{spot === p.n && <span className="mt-1 block text-muted-foreground">{p.body}</span>}</span>
          </button>
        ))}
        {!s && <p className="text-sm text-muted-foreground">Pick a number.</p>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ demos
/** Custom role simulator: uses the app's own canOpenPath (the same check as the sidebar and route guard). */
export function CustomRoleSimulator() {
  const [base, setBase] = useState<'manager' | 'hr' | 'employee'>('manager');
  const [on, setOn] = useState<Set<string>>(new Set(['daily_reports', 'scheduling']));
  const [apps, setApps] = useState<Set<string>>(new Set());
  const toggles = CUSTOM_ROLE_FEATURES[base];
  const persona = PERSONAS.find((p) => p.baseRole === base && (base !== 'hr' || p.id === 'hr_full'))!;
  const sidebar = persona.sidebar.filter((l) => SIDEBAR_PATHS[l]);
  const open = sidebar.filter((l) => canOpenPath(SIDEBAR_PATHS[l], true, (k) => on.has(k)));
  const flip = (set: Set<string>, k: string, fn: (s: Set<string>) => void) => { const n = new Set(set); n.has(k) ? n.delete(k) : n.add(k); fn(n); };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">Base role</span>
          <Select value={base} onValueChange={(v) => { setBase(v as typeof base); setOn(new Set()); setApps(new Set()); }}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="manager">Store Account</SelectItem>
              <SelectItem value="hr">HR</SelectItem>
              <SelectItem value="employee">Employee</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {toggles.map((t) => (
            <label key={t.key} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm hover:bg-muted/40">
              <span className="truncate">{t.label}</span>
              <Switch checked={on.has(t.key)} onCheckedChange={() => flip(on, t.key, setOn)} />
            </label>
          ))}
        </div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Extra app access</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {CUSTOM_ROLE_APPS.filter((a) => !(base === 'manager' && a.hiddenForManager)).map((a) => (
            <label key={a.key} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm hover:bg-muted/40">
              <span className="truncate">{a.label}</span>
              <Switch checked={apps.has(a.key)} onCheckedChange={() => flip(apps, a.key, setApps)} />
            </label>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border bg-gradient-to-br from-primary/5 to-transparent p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">What this login would see</div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {sidebar.map((l) => {
            const ok = open.includes(l);
            return <span key={l} className={`rounded-full border px-2.5 py-1 text-xs transition-all ${ok ? 'border-primary/40 bg-primary/10 font-semibold text-primary' : 'text-muted-foreground line-through opacity-60'}`}>{l}</span>;
          })}
        </div>
        <div className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Apps</div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Niza HR</span>
          {CUSTOM_ROLE_APPS.filter((a) => apps.has(a.key)).map((a) => <span key={a.key} className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{a.label}</span>)}
        </div>
        <p className="mt-5 text-xs text-muted-foreground">
          Worked out with the app's own page check (the same one the sidebar and route guard use). Pages without a toggle (Home, My Profile) are always open.
          Data inside each page is still limited to the role's organisation / branches by the database.
        </p>
      </div>
    </div>
  );
}

/** Before / after: what a store account sees for each Timesheets & Rota protection setting. */
export function TimesheetProtectionDemo() {
  const [mode, setMode] = useState<'disabled' | 'passcode' | 'two_factor'>('passcode');
  const [own, setOwn] = useState(true);
  const result =
    mode === 'disabled'
      ? { icon: ShieldCheck, title: 'Opens straight away', body: 'No passcode or code is asked for.', tone: 'from-emerald-50' }
      : mode === 'passcode'
        ? own
          ? { icon: KeyRound, title: 'Passcode box first', body: 'Accepts this store\'s passcode or the Super Admin master passcode. Unlocked for 8 hours; a wrong one is refused.', tone: 'from-amber-50' }
          : { icon: ShieldCheck, title: 'Opens straight away (today)', body: 'The passcode box is only shown to stores that have their own passcode. A store with only the master passcode set is not asked. Flagged as a possible gap.', tone: 'from-sky-50' }
        : { icon: Mail, title: '6-digit code by email', body: 'The store must enter an emailed code before editing (partly checked in code).', tone: 'from-violet-50' };
  const Icon = result.icon;
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-sm font-medium">Settings → Security → Timesheets & Rota Access Verification</div>
          <div className="inline-flex rounded-xl border p-1">
            {([['disabled', 'Direct Access'], ['passcode', 'Passcode Protected'], ['two_factor', '2FA Enforced']] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => setMode(v)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${mode === v ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>{l}</button>
            ))}
          </div>
        </div>
        {mode === 'passcode' && (
          <label className="flex items-center justify-between rounded-xl border px-3 py-2 text-sm">
            This store has its own passcode
            <Switch checked={own} onCheckedChange={setOwn} />
          </label>
        )}
      </div>
      <div key={mode + own} className={`rounded-2xl border bg-gradient-to-br ${result.tone} to-transparent p-5 animate-in fade-in zoom-in-95 dark:from-muted`}>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">A store account opening Scheduling</div>
        <div className="mt-3 flex items-center gap-3"><span className="rounded-xl bg-card p-2 shadow"><Icon className="h-5 w-5 text-primary" /></span><span className="font-semibold">{result.title}</span></div>
        <p className="mt-3 text-sm text-muted-foreground">{result.body}</p>
        {mode === 'passcode' && own && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm text-muted-foreground"><Lock className="h-4 w-4" />Enter passcode…</div>
        )}
      </div>
    </div>
  );
}

/** Price tag playground using the real level rules from src/lib/fuelLevels.ts. */
export function PriceTagDemo() {
  const [prices, setPrices] = useState('157.9, 158.9, 160.9, 162.3, 168.9');
  const list = prices.split(/[,\s]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const stats = levelStats(list);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Prices in a list (pence)</span>
        <Input value={prices} onChange={(e) => setPrices(e.target.value)} className="max-w-md" />
      </div>
      <div className="flex flex-wrap gap-3">
        {list.map((p, i) => (
          <div key={i} className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 shadow-sm animate-in fade-in">
            <span className="font-semibold tabular-nums">{p.toFixed(1)}p</span>
            <PriceTag level={priceLevel(p, stats)} />
          </div>
        ))}
      </div>
      {stats && <p className="text-xs text-muted-foreground">Average of this list: {(list.reduce((a, b) => a + b, 0) / list.length).toFixed(1)}p. Same rules as the live station tables.</p>}
    </div>
  );
}

export { iconFor, MODULES };
