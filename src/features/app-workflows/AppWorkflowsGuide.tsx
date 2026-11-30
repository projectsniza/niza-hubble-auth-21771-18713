import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Search, Workflow as WorkflowIcon, Sparkles, X, ArrowRight, ChevronLeft, ChevronRight, Play, Pause, Map as MapIcon,
  LayoutGrid, MousePointerClick, FlaskConical, ShieldQuestion, Database, Code2, Route, Layers,
} from 'lucide-react';
import type { BaseRole, PersonaId } from './types';
import { APPS, PERSONAS, SIDEBAR_PATHS } from './data/roles';
import { MODULES, type ModuleDef, type ScreenDef } from './data/modules';
import { WORKFLOWS, LANE_LABEL } from './data/workflows';
import { INVENTORY } from './data/inventory';
import { APP_HUE, CONTROL_GROUPS, controlCount, iconFor, inventoryFor, moduleControlCount, moduleRoles, rolesForRoute } from './lib';
import {
  AppMap, CustomRoleSimulator, FeatureCard, HotspotGallery, PriceTagDemo, RoleChips, StatusPill, Swimlane,
  TimesheetProtectionDemo, useWalkthrough,
} from './parts';

type Hit = { kind: string; label: string; sub: string; go: () => void };

const DEPTH_LABEL = { deep: 'Explained in detail', standard: 'Summary + every control', outline: 'Every control (from code)' } as const;

export default function AppWorkflowsGuide() {
  const [persona, setPersona] = useState<PersonaId>('super_admin');
  const [moduleId, setModuleId] = useState<string | null>(null);
  const [route, setRoute] = useState<string | null>(null);
  const [wfId, setWfId] = useState(WORKFLOWS[0].id);
  const [step, setStep] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const explorerRef = useRef<HTMLDivElement>(null);
  const flowsRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const p = PERSONAS.find((x) => x.id === persona)!;
  const role: BaseRole | null = persona === 'custom' ? null : p.baseRole;

  const openModule = (id: string, screenRoute?: string) => {
    const m = MODULES.find((x) => x.id === id);
    if (!m) return;
    setModuleId(id);
    setRoute(screenRoute || m.screens[0].route);
    requestAnimationFrame(() => explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const openRoute = (r: string) => {
    const m = MODULES.find((x) => x.screens.some((s) => s.route === r || r.startsWith(s.route + '/')));
    if (m) openModule(m.id, m.screens.find((s) => s.route === r)?.route);
  };
  const openWorkflow = (id: string, stepId?: string) => {
    setWfId(id);
    if (stepId) setStep(stepId);
    requestAnimationFrame(() => flowsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  // Ctrl / Cmd + K focuses search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); setSearchOpen(true); }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ---- search index (modules, screens, features, every control, workflows, roles)
  const index = useMemo<Hit[]>(() => {
    const hits: Hit[] = [];
    MODULES.forEach((m) => {
      hits.push({ kind: 'Module', label: m.name, sub: m.tagline, go: () => openModule(m.id) });
      m.screens.forEach((s) => {
        hits.push({ kind: 'Screen', label: s.name, sub: `${m.name} · ${s.route}`, go: () => openModule(m.id, s.route) });
        s.features?.forEach((f) => hits.push({ kind: 'Feature', label: f.name, sub: `${s.name} · ${f.what}`, go: () => openModule(m.id, s.route) }));
        const inv = inventoryFor(s.route);
        CONTROL_GROUPS.forEach((g) => (inv[g.key] as string[]).forEach((c) => hits.push({ kind: g.label.split(' ')[0], label: c, sub: `${m.name} › ${s.name}`, go: () => openModule(m.id, s.route) })));
      });
    });
    WORKFLOWS.forEach((w) => {
      hits.push({ kind: 'Workflow', label: w.title, sub: w.summary, go: () => openWorkflow(w.id) });
      w.steps.forEach((st) => hits.push({ kind: 'Step', label: st.title, sub: `${w.title} · ${LANE_LABEL[st.lane]}`, go: () => openWorkflow(w.id, st.id) }));
    });
    PERSONAS.forEach((r) => hits.push({ kind: 'Role', label: r.name, sub: r.short, go: () => setPersona(r.id) }));
    return hits;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const words = q.split(/\s+/);
    return index.filter((h) => words.every((w) => `${h.label} ${h.sub}`.toLowerCase().includes(w))).slice(0, 40);
  }, [query, index]);

  const totals = useMemo(() => {
    const screens = MODULES.flatMap((m) => m.screens);
    return {
      screens: screens.length,
      controls: Object.values(INVENTORY).reduce((n, inv) => n + controlCount(inv), 0),
      features: screens.reduce((n, s) => n + (s.features?.length || 0), 0),
      deep: screens.filter((s) => s.depth === 'deep').length,
      standard: screens.filter((s) => s.depth === 'standard').length,
      outline: screens.filter((s) => s.depth === 'outline').length,
    };
  }, []);

  const visibleModules = MODULES.filter((m) => !role || moduleRoles(m.id).includes(role));
  const activeModule = MODULES.find((m) => m.id === moduleId) || null;
  const wf = WORKFLOWS.find((w) => w.id === wfId)!;
  const walk = useWalkthrough(wf, setStep);
  const currentStep = wf.steps.find((s) => s.id === step) || null;

  return (
    <div className="mx-auto max-w-[1400px] space-y-14 px-4 pb-24 pt-6 md:px-8">
      {/* ------------------------------------------------ hero + search */}
      <section className="relative overflow-hidden rounded-[28px] border bg-gradient-to-br from-emerald-50 via-background to-amber-50/60 p-6 md:p-10 dark:from-emerald-950/30 dark:to-background">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-300/30 blur-3xl" />
        <div className="relative space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-semibold text-primary"><WorkflowIcon className="h-3.5 w-3.5" /> App Workflows</div>
          <h1 className="max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">How Niza Cloud works, <span className="bg-gradient-to-r from-emerald-700 to-lime-600 bg-clip-text text-transparent">screen by screen</span></h1>
          <p className="max-w-2xl text-muted-foreground">Pick a role, open any module and see every screen, control and workflow. The controls are read straight from the app's code.</p>

          <div className="relative max-w-2xl">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search any button, field, screen or workflow…"
              className="h-12 rounded-2xl bg-card pl-11 pr-20 text-base shadow-sm"
            />
            <kbd className="absolute right-4 top-1/2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:block">Ctrl K</kbd>
            {searchOpen && results.length > 0 && (
              <div className="absolute z-30 mt-2 max-h-[60vh] w-full overflow-y-auto rounded-2xl border bg-popover p-2 shadow-2xl animate-in fade-in slide-in-from-top-1">
                {results.map((h, i) => (
                  <button key={i} type="button" onClick={() => { h.go(); setSearchOpen(false); }} className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-muted">
                    <Badge variant="secondary" className="mt-0.5 shrink-0 text-[10px]">{h.kind}</Badge>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{h.label}</span><span className="block truncate text-xs text-muted-foreground">{h.sub}</span></span>
                  </button>
                ))}
              </div>
            )}
            {searchOpen && query.trim().length >= 2 && results.length === 0 && (
              <div className="absolute z-30 mt-2 w-full rounded-2xl border bg-popover p-4 text-sm text-muted-foreground shadow-xl">No matches.</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Apps', APPS.length], ['Modules', MODULES.length], ['Screens', totals.screens],
              ['Controls found', totals.controls], ['Explained features', totals.features], ['Workflows', WORKFLOWS.length],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl border bg-card/80 p-4 backdrop-blur">
                <div className="text-2xl font-bold tabular-nums">{(v as number).toLocaleString('en-GB')}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
      {searchOpen && <div className="fixed inset-0 z-20" onClick={() => setSearchOpen(false)} aria-hidden />}

      {/* ------------------------------------------------ roles */}
      <section className="space-y-5">
        <SectionTitle icon={Sparkles} title="Choose a role" text="Everything below follows the role you pick: the map, the modules and who can use each control." />
        <div className="flex gap-3 overflow-x-auto pb-2">
          {PERSONAS.map((r) => {
            const Icon = iconFor(r.icon);
            const sel = r.id === persona;
            return (
              <button key={r.id} type="button" onClick={() => setPersona(r.id)} className={`min-w-[190px] rounded-2xl border p-4 text-left transition-all ${sel ? 'border-primary bg-primary text-primary-foreground shadow-lg' : 'bg-card hover:-translate-y-0.5 hover:shadow-md'}`}>
                <Icon className="h-5 w-5" />
                <div className="mt-3 font-semibold">{r.name}</div>
                <div className={`mt-0.5 text-xs ${sel ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>{r.short}</div>
              </button>
            );
          })}
        </div>
        <div key={persona} className="grid gap-4 animate-in fade-in slide-in-from-bottom-2 lg:grid-cols-3">
          <div className="space-y-4 rounded-3xl border bg-card p-6 lg:col-span-1">
            <Info label="What they can see">{p.scope}</Info>
            <Info label="How it is given">{p.howAssigned}</Info>
            {p.notes?.length ? <Info label="Good to know"><ul className="list-disc space-y-1 pl-4">{p.notes.map((n) => <li key={n}>{n}</li>)}</ul></Info> : null}
          </div>
          <div className="rounded-3xl border bg-card p-6">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Responsibilities</div>
            <ol className="mt-3 space-y-3">
              {p.responsibilities.map((r, i) => (
                <li key={r} className="flex gap-3 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{i + 1}</span>{r}</li>
              ))}
            </ol>
          </div>
          <div className="rounded-3xl border bg-card p-6">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Sidebar, in order</div>
            {p.sidebar.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.sidebar.map((l) => (
                  <button key={l} type="button" onClick={() => SIDEBAR_PATHS[l] && openRoute(SIDEBAR_PATHS[l])} className="rounded-full border px-2.5 py-1 text-xs hover:border-primary hover:bg-primary/5">{l}</button>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Depends on the toggles. Try the simulator in "Try it yourself" below.</p>
            )}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ map */}
      <section className="space-y-5">
        <SectionTitle icon={MapIcon} title="Application map" text="Seven apps around Niza Cloud, their modules on the outer ring, dashed lines where modules work together. Faded modules are closed to the chosen role. Click any module." />
        <div className="rounded-3xl border bg-card p-2 md:p-6"><AppMap role={role} onOpen={(id) => openModule(id)} active={moduleId} /></div>
      </section>

      {/* ------------------------------------------------ bento */}
      <section className="space-y-5">
        <SectionTitle icon={LayoutGrid} title={`Modules for ${p.name}`} text={`${visibleModules.length} of ${MODULES.length} modules open to this role.`} />
        <div className="grid auto-rows-[minmax(150px,auto)] gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleModules.map((m, i) => <ModuleTile key={m.id} m={m} big={m.screens.some((s) => s.depth === 'deep') && i % 3 === 0} onOpen={() => openModule(m.id)} />)}
        </div>
      </section>

      {/* ------------------------------------------------ explorer */}
      <div ref={explorerRef} className="scroll-mt-6">
        {activeModule && route && (
          <ModuleExplorer m={activeModule} route={route} onRoute={setRoute} onClose={() => setModuleId(null)} onWorkflow={openWorkflow} />
        )}
      </div>

      {/* ------------------------------------------------ workflows */}
      <section ref={flowsRef} className="scroll-mt-6 space-y-5">
        <SectionTitle icon={WorkflowIcon} title="Workflows across roles" text="Who does what, in what order, and what the system does by itself. Click a step, or play the walkthrough." />
        <div className="flex flex-wrap gap-2">
          {WORKFLOWS.map((w) => {
            const Icon = iconFor(w.icon);
            return (
              <Button key={w.id} variant={w.id === wfId ? 'default' : 'outline'} size="sm" className="gap-2 rounded-full" onClick={() => setWfId(w.id)}>
                <Icon className="h-4 w-4" />{w.title}
              </Button>
            );
          })}
        </div>
        <div className="rounded-3xl border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
            <div><div className="font-semibold">{wf.title}</div><div className="text-sm text-muted-foreground">{wf.summary}</div></div>
            <div className="flex items-center gap-1">
              <Button size="icon" variant="ghost" onClick={walk.prev} aria-label="Previous step"><ChevronLeft className="h-4 w-4" /></Button>
              <Button size="sm" className="gap-1.5 rounded-full" onClick={walk.toggle}>{walk.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{walk.playing ? 'Pause' : 'Play walkthrough'}</Button>
              <Button size="icon" variant="ghost" onClick={walk.next} aria-label="Next step"><ChevronRight className="h-4 w-4" /></Button>
              <span className="ml-2 text-xs tabular-nums text-muted-foreground">{walk.index + 1}/{walk.total}</span>
            </div>
          </div>
          <div className="p-4"><Swimlane wf={wf} activeStep={step} onStep={(id) => { setStep(id); walk.sync(id); }} /></div>
          {currentStep && (
            <div key={currentStep.id} className="grid gap-4 border-t p-5 animate-in fade-in md:grid-cols-[1fr_auto]">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{LANE_LABEL[currentStep.lane]} · {currentStep.kind}</div>
                <div className="mt-1 text-lg font-semibold">{currentStep.title}</div>
                <p className="mt-1 text-sm text-muted-foreground">{currentStep.detail}</p>
              </div>
              <div className="flex items-start gap-2">
                <StatusPill status={currentStep.status} />
                {currentStep.moduleId && <Button size="sm" variant="outline" className="gap-1" onClick={() => openModule(currentStep.moduleId!)}>Open module <ArrowRight className="h-3.5 w-3.5" /></Button>}
              </div>
            </div>
          )}
          {/* timeline */}
          <div className="flex gap-2 overflow-x-auto border-t p-5">
            {[...wf.steps].sort((a, b) => a.col - b.col).map((s, i) => (
              <button key={s.id} type="button" onClick={() => { setStep(s.id); walk.sync(s.id); }} className={`min-w-[150px] rounded-xl border px-3 py-2 text-left text-xs transition-colors ${step === s.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'}`}>
                <span className="font-bold text-primary">{i + 1}.</span> {s.title}
              </button>
            ))}
          </div>
          <div className="border-t px-5 py-3 text-[11px] text-muted-foreground">Read from: {wf.source.join(' · ')}</div>
        </div>
      </section>

      {/* ------------------------------------------------ hotspots */}
      <section className="space-y-5">
        <SectionTitle icon={MousePointerClick} title="Screens with numbered hotspots" text="Click a number to see what that part of the screen does. Use zoom for a closer look." />
        <div className="rounded-3xl border bg-card p-5 md:p-6"><HotspotGallery /></div>
      </section>

      {/* ------------------------------------------------ demos */}
      <section className="space-y-5">
        <SectionTitle icon={FlaskConical} title="Try it yourself" text="Safe demonstrations with sample data. Nothing here changes the real app." />
        <Demo title="Custom role simulator" text="Switch page toggles and app access and see exactly which pages a login would open."><CustomRoleSimulator /></Demo>
        <Demo title="Before and after: timesheet protection" text="What a store account sees for each Security setting."><TimesheetProtectionDemo /></Demo>
        <Demo title="Fuel price tags" text="Type a list of prices and watch the Cheapest / Low / Average / High tags update."><PriceTagDemo /></Demo>
      </section>

      {/* ------------------------------------------------ coverage */}
      <section className="space-y-5">
        <SectionTitle icon={ShieldQuestion} title="How complete this guide is" text="Honest coverage. Every control listed comes from the code; behaviour is only described where it was checked." />
        <div className="grid gap-4 md:grid-cols-3">
          <Coverage label={DEPTH_LABEL.deep} n={totals.deep} total={totals.screens} tone="bg-emerald-500" />
          <Coverage label={DEPTH_LABEL.standard} n={totals.standard} total={totals.screens} tone="bg-sky-500" />
          <Coverage label={DEPTH_LABEL.outline} n={totals.outline} total={totals.screens} tone="bg-amber-500" />
        </div>
        <div className="rounded-3xl border bg-card p-5 text-sm text-muted-foreground">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>"Every control" lists are generated from the JSX of each screen and its components: labels are exact, but text that is built while the app runs (names, counts) is not shown.</li>
            <li>Screens marked "Every control (from code)" list their controls without explaining each one yet.</li>
            <li>Who can open a screen is worked out with the app's own route check; custom roles can open more or less depending on their toggles.</li>
            <li>The hotspot screens are drawn mock-ups with sample data, not live screenshots.</li>
            <li>Possible gap noticed: with Passcode Protected on, a store without its own passcode is not asked for the master passcode.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ pieces
function SectionTitle({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="rounded-2xl bg-primary/10 p-2.5 text-primary"><Icon className="h-5 w-5" /></span>
      <div><h2 className="text-xl font-bold tracking-tight md:text-2xl">{title}</h2><p className="mt-0.5 max-w-3xl text-sm text-muted-foreground">{text}</p></div>
    </div>
  );
}
function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div><div className="mt-1 text-sm">{children}</div></div>;
}
function Demo({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border bg-card p-5 md:p-6">
      <div className="mb-5"><div className="font-semibold">{title}</div><div className="text-sm text-muted-foreground">{text}</div></div>
      {children}
    </div>
  );
}
function Coverage({ label, n, total, tone }: { label: string; n: number; total: number; tone: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-baseline justify-between"><span className="text-2xl font-bold">{n}</span><span className="text-xs text-muted-foreground">of {total} screens</span></div>
      <div className="mt-1 text-sm">{label}</div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full ${tone}`} style={{ width: `${(n / total) * 100}%` }} /></div>
    </div>
  );
}

function ModuleTile({ m, big, onOpen }: { m: ModuleDef; big: boolean; onOpen: () => void }) {
  const Icon = iconFor(m.icon);
  const hue = APP_HUE[m.app];
  const deep = m.screens.filter((s) => s.depth === 'deep').length;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-card p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${big ? 'sm:col-span-2 sm:row-span-2' : ''}`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-40 blur-2xl transition-opacity group-hover:opacity-70" style={{ background: `hsl(${hue} 80% 70%)` }} />
      <div className="relative">
        <span className="inline-flex rounded-2xl p-2.5" style={{ background: `hsl(${hue} 70% 94%)`, color: `hsl(${hue} 70% 30%)` }}><Icon className="h-5 w-5" /></span>
        <div className={`mt-4 font-semibold ${big ? 'text-xl' : ''}`}>{m.name}</div>
        <div className="mt-1 text-sm text-muted-foreground">{m.tagline}</div>
      </div>
      <div className="relative mt-4 space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{m.screens.length} screen{m.screens.length === 1 ? '' : 's'}</span>
          <span>{moduleControlCount(m.id)} controls</span>
          {deep > 0 && <span className="font-semibold text-primary">{deep} explained</span>}
        </div>
        {big && <RoleChips roles={moduleRoles(m.id)} size="xs" />}
      </div>
    </button>
  );
}

function ModuleExplorer({ m, route, onRoute, onClose, onWorkflow }: { m: ModuleDef; route: string; onRoute: (r: string) => void; onClose: () => void; onWorkflow: (id: string) => void }) {
  const Icon = iconFor(m.icon);
  const screen = m.screens.find((s) => s.route === route) || m.screens[0];
  const groups = m.screens.reduce<Record<string, ScreenDef[]>>((acc, s) => { (acc[s.submodule || 'Screens'] ||= []).push(s); return acc; }, {});
  const relatedFlows = WORKFLOWS.filter((w) => w.steps.some((s) => s.moduleId === m.id));
  return (
    <section className="overflow-hidden rounded-[28px] border bg-card shadow-sm animate-in fade-in slide-in-from-bottom-3">
      <div className="flex flex-wrap items-center gap-4 border-b bg-gradient-to-r from-primary/10 to-transparent p-6">
        <span className="rounded-2xl bg-card p-3 shadow-sm"><Icon className="h-6 w-6 text-primary" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{APPS.find((a) => a.id === m.app)?.name} · Module</div>
          <h2 className="text-2xl font-bold tracking-tight">{m.name}</h2>
          <p className="text-sm text-muted-foreground">{m.tagline}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close module"><X className="h-5 w-5" /></Button>
      </div>
      <div className="grid lg:grid-cols-[260px_1fr]">
        <nav className="space-y-4 border-b p-4 lg:border-b-0 lg:border-r">
          {Object.entries(groups).map(([g, list]) => (
            <div key={g}>
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{g}</div>
              {list.map((s) => (
                <button key={s.route} type="button" onClick={() => onRoute(s.route)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${s.route === screen.route ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
                  <span className="truncate">{s.name}</span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${s.depth === 'deep' ? 'bg-emerald-400' : s.depth === 'standard' ? 'bg-sky-400' : 'bg-amber-400'}`} title={DEPTH_LABEL[s.depth]} />
                </button>
              ))}
            </div>
          ))}
          {relatedFlows.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Workflows</div>
              {relatedFlows.map((w) => <button key={w.id} type="button" onClick={() => onWorkflow(w.id)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted"><WorkflowIcon className="h-3.5 w-3.5 text-primary" /><span className="truncate">{w.title}</span></button>)}
            </div>
          )}
        </nav>
        <ScreenPanel key={screen.route} s={screen} />
      </div>
    </section>
  );
}

function ScreenPanel({ s }: { s: ScreenDef }) {
  const inv = inventoryFor(s.route);
  const roles = rolesForRoute(s.route);
  const [filter, setFilter] = useState('');
  const [group, setGroup] = useState<string>('all');
  const f = filter.trim().toLowerCase();
  const shownGroups = CONTROL_GROUPS.filter((g) => (inv[g.key] as string[]).length && (group === 'all' || group === g.key));
  return (
    <div className="min-w-0 space-y-8 p-6 animate-in fade-in">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-semibold">{s.name}</h3>
          <Badge variant="outline" className="gap-1 font-mono text-[11px]"><Route className="h-3 w-3" />{s.route}</Badge>
          <Badge variant="secondary" className="text-[11px]">{DEPTH_LABEL[s.depth]}</Badge>
        </div>
        <p className="text-muted-foreground">{s.summary}</p>
        <div className="flex flex-wrap items-center gap-2 text-sm"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Who can open it</span><RoleChips roles={roles} /></div>
        {s.notes?.map((n) => <p key={n} className="rounded-xl border-l-4 border-primary bg-primary/5 px-3 py-2 text-sm">{n}</p>)}
      </div>

      {s.features?.length ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold"><Layers className="h-4 w-4 text-primary" />Features explained · tap to open</div>
          <div className="grid gap-3 xl:grid-cols-2">{s.features.map((ft) => <FeatureCard key={ft.id} feature={ft} />)}</div>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold"><MousePointerClick className="h-4 w-4 text-primary" />Every control on this screen ({controlCount(inv)})</div>
          <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter controls…" className="h-8 max-w-[220px]" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setGroup('all')} className={`rounded-full border px-2.5 py-1 text-xs ${group === 'all' ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>All</button>
          {CONTROL_GROUPS.filter((g) => (inv[g.key] as string[]).length).map((g) => (
            <button key={g.key} type="button" onClick={() => setGroup(g.key)} className={`rounded-full border px-2.5 py-1 text-xs ${group === g.key ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>{g.label} · {(inv[g.key] as string[]).length}</button>
          ))}
        </div>
        {controlCount(inv) === 0 && <p className="text-sm text-muted-foreground">No fixed labels found in the code for this screen (it is mostly built from live data).</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {shownGroups.map((g) => {
            const items = (inv[g.key] as string[]).filter((x) => !f || x.toLowerCase().includes(f));
            if (!items.length) return null;
            return (
              <div key={g.key} className="rounded-2xl border p-4">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{g.label}</div>
                <div className="flex flex-wrap gap-1.5">{items.map((x) => <span key={x} className="rounded-lg border bg-muted/40 px-2 py-1 text-xs">{x}</span>)}</div>
              </div>
            );
          })}
        </div>
      </div>

      {(inv.tables.length || inv.functions.length || inv.rpcs.length) ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold"><Database className="h-4 w-4 text-primary" />Data it reads and writes</div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {inv.tables.map((t) => <span key={t} className="rounded-md bg-sky-50 px-2 py-1 font-mono text-sky-800 dark:bg-sky-950/40 dark:text-sky-200">{t}</span>)}
            {inv.rpcs.map((t) => <span key={t} className="rounded-md bg-violet-50 px-2 py-1 font-mono text-violet-800 dark:bg-violet-950/40 dark:text-violet-200">{t}()</span>)}
            {inv.functions.map((t) => <span key={t} className="rounded-md bg-amber-50 px-2 py-1 font-mono text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">⚡ {t}</span>)}
          </div>
          <p className="text-[11px] text-muted-foreground">Blue: tables · purple: database functions · amber: server functions. Includes shared components used on the screen.</p>
        </div>
      ) : null}

      {inv.files.length > 0 && (
        <details className="rounded-2xl border p-4 text-xs text-muted-foreground">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold text-foreground"><Code2 className="h-4 w-4" />Read from {inv.files.length} file{inv.files.length === 1 ? '' : 's'}</summary>
          <div className="mt-3 grid gap-1 font-mono sm:grid-cols-2">{inv.files.map((x) => <span key={x} className="truncate">{x}</span>)}</div>
        </details>
      )}
    </div>
  );
}
