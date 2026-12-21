import { formatHours } from '@/lib/formatHours';

export interface ScheduleEntry {
  entry_date: string;
  shift_start_time?: string | null;
  shift_end_time?: string | null;
  holiday_hours?: number | null;
  sick_hours?: number | null;
}

export interface ScheduleRow {
  name: string;
  temporary?: boolean;
  /** Worked out by the caller with the timesheet rules */
  hours: number;
  entries: ScheduleEntry[];
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const clock = (time?: string | null) => {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/** What a day shows on the printed schedule. Sickness is printed as "Absent", because the sheet goes on a wall. */
export function scheduleDayText(entry?: ScheduleEntry): string {
  if (!entry) return '';
  const start = clock(entry.shift_start_time);
  const end = clock(entry.shift_end_time);
  if (start || end) return `${start || '?'} - ${end || '?'}`;
  if (Number(entry.holiday_hours) > 0) return 'Holiday';
  if (Number(entry.sick_hours) > 0) return 'Absent';
  return '';
}

export function buildWeeklyScheduleHtml({ branchName, days, rows, showHours, printedOn }: {
  branchName: string;
  days: { date: string; weekday: string; label: string }[];
  rows: ScheduleRow[];
  showHours: boolean;
  printedOn: string;
}): string {
  const title = `Weekly Schedule - ${branchName} - ${days[0].label} to ${days[6].label}`;
  const body = rows.map(row => {
    const byDate = new Map(row.entries.map(e => [e.entry_date, e]));
    const cells = days.map(d => {
      const text = scheduleDayText(byDate.get(d.date));
      return `<td class="${text === 'Holiday' || text === 'Absent' ? 'away' : ''}">${text ? text.replace(' - ', '<br>') : '-'}</td>`;
    }).join('');
    return `<tr><th scope="row">${escapeHtml(row.name)}${row.temporary ? ' <small>(Temp)</small>' : ''}</th>${cells}${showHours ? `<td class="hours">${formatHours(row.hours)}</td>` : ''}</tr>`;
  }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; padding: 12px; font: 12px Arial, Helvetica, sans-serif; color: #111; background: #fff; }
header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 10px; }
h1 { margin: 0 0 3px; font-size: 20px; }
p { margin: 0; font-size: 13px; }
footer { margin-top: 8px; font-size: 10px; color: #555; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { border: 1px solid #777; padding: 5px 3px; text-align: center; line-height: 1.35; overflow-wrap: anywhere; }
thead { display: table-header-group; }
thead th { background: #e8f1ec; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
thead th span { display: block; font-weight: normal; font-size: 11px; }
tr { break-inside: avoid; }
th:first-child { width: 17%; text-align: left; padding-left: 6px; }
.hours { font-weight: bold; } .hours, thead .hours { width: 7%; }
.away { background: #f3f3f3; font-style: italic; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
@media print { body { padding: 0; } }
</style></head><body>
<header><div><h1>${escapeHtml(branchName)}</h1><p>Weekly schedule: ${escapeHtml(days[0].label)} to ${escapeHtml(days[6].label)}</p></div></header>
<table><thead><tr><th scope="col">Name</th>${days.map(d => `<th scope="col">${escapeHtml(d.weekday)}<span>${escapeHtml(d.label)}</span></th>`).join('')}${showHours ? '<th scope="col" class="hours">Hours</th>' : ''}</tr></thead>
<tbody>${body}</tbody></table>
<footer>Printed ${escapeHtml(printedOn)}</footer>
</body></html>`;
}
