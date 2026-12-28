import { format } from 'date-fns';
import {
  BODY_PARTS, INCIDENT_STATUSES, INCIDENT_TYPES, INJURY_TYPES, RISK_KINDS, RISK_STATUSES, SEVERITIES,
  safetyFiles, safetyLabel, type RiskKind,
} from '@/lib/nizaSafe';

/* eslint-disable @typescript-eslint/no-explicit-any */

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export interface PrintDetails {
  organization?: string;
  branch?: string;
  /** Who reported or created the record. */
  person?: string;
  printedOn: Date;
}

type Row = [label: string, value: unknown];
interface Section { title: string; rows: Row[] }

const longDate = (value?: string | null) => {
  if (!value) return '';
  // A plain date has no time zone: read it as that calendar day.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : format(date, 'd MMMM yyyy');
};
const longDateTime = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format(date, 'd MMMM yyyy, HH:mm');
};
const listText = (value: unknown) => (Array.isArray(value) ? value.filter(Boolean).join(', ') : value);

/** Text over a few lines goes across the whole page, so a long report does not sit in a narrow column. */
const isLong = (text: string) => text.length > 160 || text.split('\n').length > 3;

function sectionHtml({ title, rows }: Section): string {
  const filled = rows
    .map(([label, value]) => [label, String(value ?? '').trim()] as const)
    .filter(([, text]) => text);
  if (filled.length === 0) return '';
  const body = filled.map(([label, text]) => (isLong(text)
    ? `<tr class="long"><td colspan="2"><b>${escapeHtml(label)}</b><div>${escapeHtml(text)}</div></td></tr>`
    : `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(text)}</td></tr>`)).join('');
  return `<section><h2>${escapeHtml(title)}</h2><table><tbody>${body}</tbody></table></section>`;
}

function documentHtml({ title, name, id, sections, signatures, details }: {
  title: string;
  name: string;
  id?: string;
  sections: Section[];
  signatures: { label: string; name?: string }[];
  details: PrintDetails;
}): string {
  const place = [details.organization, details.branch].filter(Boolean).join(' - ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(`${title} - ${name}`)}</title><style>
@page { size: A4 portrait; margin: 14mm; }
* { box-sizing: border-box; }
body { margin: 0 auto; padding: 16px; max-width: 800px; font: 13px/1.45 Arial, Helvetica, sans-serif; color: #111; background: #fff; }
header { border-bottom: 2px solid #111; padding-bottom: 8px; }
h1 { margin: 0 0 4px; font-size: 20px; }
header p { margin: 0; font-size: 12px; color: #444; }
h2 { margin: 16px 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.4px; break-after: avoid; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { border: 1px solid #888; padding: 6px 9px; vertical-align: top; text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; }
th { width: 34%; background: #f3f3f3; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
tr { break-inside: avoid; }
tr.long { break-inside: auto; }
tr.long div { margin-top: 4px; }
.signatures { display: flex; gap: 40px; margin-top: 28px; break-inside: avoid; }
.signatures div { flex: 1; max-width: 300px; font-size: 12px; }
.signatures span { display: block; height: 42px; border-bottom: 1px solid #111; margin-bottom: 5px; }
footer { margin-top: 20px; font-size: 10px; color: #555; }
@media print { body { padding: 0; } }
</style></head><body>
<header><h1>${escapeHtml(title)}</h1>${place ? `<p>${escapeHtml(place)}</p>` : ''}<p>Reference: ${escapeHtml(id?.slice(0, 8).toUpperCase() || '-')}</p></header>
${sections.map(sectionHtml).join('')}
<div class="signatures">${signatures.map(s => `<div><span></span>${escapeHtml(s.label)}${s.name ? `: ${escapeHtml(s.name)}` : ''}<br>Date:</div>`).join('')}</div>
<footer>Niza Safe. Printed ${escapeHtml(format(details.printedOn, 'd MMMM yyyy, HH:mm'))}</footer>
</body></html>`;
}

const fileNames = (value: unknown) => safetyFiles(value).map(f => f.name).join('\n');

export function buildIncidentHtml(incident: any, details: PrintDetails): string {
  const md = (incident.medical_documents || {}) as any;
  const accident = incident.incident_type === 'accident';
  const actions = [
    md.action_first_aid && 'First Aid',
    md.action_ambulance && 'Ambulance Called',
    md.action_hospital && 'Hospital',
    md.action_police && 'Police',
    md.action_other && (md.action_other_text ? `Other: ${md.action_other_text}` : 'Other'),
  ].filter(Boolean).join(', ');
  // Every report stores "employee" from the start, so the type alone does not mean somebody was hurt.
  const hasPerson = [incident.victim_name, md.victim_address, md.victim_phone, md.victim_email, md.victim_job_title].some(Boolean);
  const hasInjury = accident || [incident.injury_type, md.body_part_injured, md.nature_of_injuries].some(Boolean);

  return documentHtml({
    title: `${accident ? 'Accident' : 'Incident'} Report`,
    name: incident.title || '',
    id: incident.id,
    details,
    sections: [
      { title: 'General Information', rows: [
        ['Title', incident.title],
        ['Type', safetyLabel(incident.incident_type, INCIDENT_TYPES)],
        ['Status', safetyLabel(incident.status, INCIDENT_STATUSES)],
        ['Date', longDate(incident.incident_date)],
        ['Time', md.incident_time],
        ['Location', incident.location_details],
        ['Date and Time Reported', longDateTime(md.reported_datetime)],
        ['Reported By', details.person],
        ['Closed On', incident.status === 'closed' ? longDate(incident.closed_at) : ''],
      ] },
      { title: accident ? 'What Happened' : 'Incident Details', rows: [['Description', incident.description]] },
      { title: accident ? 'Person Injured' : 'Person Involved', rows: hasPerson ? [
        ['Type', md.person_type === 'other' && md.person_type_other ? `Other: ${md.person_type_other}` : safetyLabel(md.person_type)],
        ['Full Name', incident.victim_name],
        ['Job Title', md.victim_job_title],
        ['Address', md.victim_address],
        ['Phone', md.victim_phone],
        ['Email', md.victim_email],
      ] : [] },
      { title: 'Injury', rows: hasInjury ? [
        ['Type of Injury', safetyLabel(incident.injury_type, INJURY_TYPES)],
        ['Body Part Injured', safetyLabel(md.body_part_injured, BODY_PARTS)],
        ['Severity', safetyLabel(md.severity, SEVERITIES)],
        ['Nature and Extent of Injuries', md.nature_of_injuries],
      ] : [] },
      { title: 'Action Taken', rows: [
        ['Actions', actions],
        ['Immediate Action Taken', md.immediate_action],
        ['First Aid Given', md.first_aid_given ? (md.first_aider_name ? `Yes, by ${md.first_aider_name}` : 'Yes') : ''],
        ['Hospital / A&E Attended', md.hospital_attended ? 'Yes' : ''],
        ['Reportable under RIDDOR', md.reported_to_riddor ? 'Yes' : accident ? 'No' : ''],
      ] },
      { title: 'Witnesses', rows: [
        ['Witness 1', [md.witness1_name, md.witness1_contact].filter(Boolean).join(', ')],
        ['Witness 2', [md.witness2_name, md.witness2_contact].filter(Boolean).join(', ')],
        ['Other Witnesses', md.witness_names],
      ] },
      { title: 'Prevention and Approval', rows: [
        ['Actions That Could Have Prevented This', md.prevention_actions],
        ['Form Completed By', md.completed_by],
        ['Signed As', md.completed_signature],
        ['Date Completed', longDate(md.completed_date)],
        ['Approved By', md.approved_by_name],
        ['Position', md.approved_by_position],
        ['Date Approved', longDate(md.approved_date)],
      ] },
      { title: 'Attached Evidence', rows: [['Files', fileNames(incident.images)]] },
    ],
    signatures: [
      { label: 'Form completed by', name: md.completed_by },
      { label: 'Approved by', name: md.approved_by_name },
    ],
  });
}

export function buildRiskHtml(item: any, kind: RiskKind, details: PrintDetails): string {
  const status: Row = ['Status', safetyLabel(item.status, RISK_STATUSES[kind])];
  const rows: Record<RiskKind, Row[]> = {
    risk: [
      ['Title', item.title],
      ['Description', item.description],
      ['Hazard Description', item.hazard_description],
      ['Control Measures', item.control_measures],
      ['Risk Level', safetyLabel(item.risk_level)],
      status,
      ['Review Date', longDate(item.review_date)],
      ['Attached Files', fileNames(item.evidence_files)],
    ],
    coshh: [
      ['Chemical Name', item.chemical_name],
      ['Storage Requirements', item.storage_requirements],
      ['Exposure Limits', item.exposure_limits],
      ['PPE Required', listText(item.ppe_requirements)],
      status,
      ['Safety Data Sheet (SDS)', item.sds_file_path ? 'Attached in Niza Safe' : 'Not attached'],
      ['SDS Expiry Date', longDate(item.sds_expiry_date)],
    ],
    hazard: [
      ['Title', item.title],
      ['Description', item.description],
      ['Location', item.location_details],
      ['Priority', safetyLabel(item.priority)],
      status,
      ['Resolution Notes', item.resolution_notes],
      ['Resolved On', longDate(item.resolved_at)],
      ['Attached Files', fileNames(item.images)],
    ],
    method: [
      ['Title', item.title],
      ['Responsibilities', item.responsibilities],
      ['Equipment', listText(item.equipment)],
      ['PPE Required', listText(item.ppe_required)],
      status,
      ['Attached Files', fileNames(item.attachments)],
    ],
  };
  const createdLabel = kind === 'hazard' ? 'Reported' : 'Created';
  return documentHtml({
    title: RISK_KINDS[kind].label,
    name: item.title || item.chemical_name || '',
    id: item.id,
    details,
    sections: [
      { title: 'Details', rows: rows[kind] },
      { title: 'Record', rows: [
        [`${createdLabel} By`, details.person],
        [`${createdLabel} On`, longDate(item.created_at)],
      ] },
    ],
    signatures: [{ label: 'Signature' }],
  });
}

/** Opens the page in a new window with the print box. False when the browser blocked the window. */
export function openPrintWindow(html: string): boolean {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  win.focus();
  // Let the page lay itself out first, or some browsers print a blank sheet.
  setTimeout(() => { if (!win.closed) win.print(); }, 300);
  return true;
}
