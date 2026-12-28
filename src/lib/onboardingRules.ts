/** Rules shared by the onboarding screens. No database access here, so they can be tested on their own. */
/* eslint-disable @typescript-eslint/no-explicit-any */

export type OnboardingFormType = 'application_form' | 'starter_checklist' | 'bank_details';

/** What each form asks for before "Save & Continue" (a draft may be saved with gaps). */
const REQUIRED_TEXT: Record<OnboardingFormType, string[]> = {
  application_form: ['position', 'title', 'name', 'address', 'postcode', 'phone', 'email', 'start_date'],
  starter_checklist: ['last_name', 'first_names', 'gender', 'date_of_birth', 'address', 'postcode', 'country', 'employment_start_date', 'statement'],
  bank_details: ['your_name', 'telephone_number', 'bank_name', 'bank_address', 'sort_code', 'account_number', 'account_holder_name'],
};
const REQUIRED_ANSWERS: Record<OnboardingFormType, string[]> = {
  application_form: ['eligible_to_work_uk', 'has_previous_employment', 'has_disability', 'has_convictions'],
  starter_checklist: ['has_student_loan'],
  bank_details: [],
};

const filled = (value: unknown) => typeof value === 'string' ? value.trim() !== '' : value !== null && value !== undefined;

/** A saved draft is not a finished form: every required answer and the declaration must be there. */
export function isFormComplete(type: OnboardingFormType, data: any): boolean {
  if (!data || data.declaration_agreed !== true) return false;
  return [...REQUIRED_TEXT[type], ...REQUIRED_ANSWERS[type]].every(key => filled(data[key]));
}

/**
 * The details already on the employee record, for printing a form nobody has filled in yet.
 * Answers and declarations stay blank: only the employee can give those.
 */
export function blankFormData(type: OnboardingFormType, employee: any, application: any = {}): Record<string, any> {
  const fullName = `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || application?.name || '';
  if (type === 'application_form') {
    return {
      organization_id: employee?.organization_id,
      branch_id: employee?.branch_id,
      name: fullName,
      position: employee?.job_title || '',
      phone: employee?.phone || '',
      email: employee?.email || '',
      address: employee?.address || '',
      start_date: employee?.join_date || '',
      declaration_agreed: false,
    };
  }
  if (type === 'starter_checklist') {
    return {
      first_names: employee?.first_name || '',
      last_name: employee?.last_name || '',
      gender: '',
      date_of_birth: employee?.date_of_birth || '',
      address: employee?.address || application?.address || '',
      postcode: application?.postcode || '',
      country: '',
      national_insurance: employee?.national_insurance_number || '',
      employment_start_date: employee?.join_date || application?.start_date || '',
      statement: '',
      has_student_loan: null,
      repaying_direct: null,
      declaration_agreed: false,
    };
  }
  return {
    your_name: fullName,
    telephone_number: employee?.phone || application?.phone || '',
    bank_name: '',
    bank_address: '',
    bank_telephone: '',
    sort_code: '',
    account_number: '',
    building_society_roll: '',
    account_holder_name: fullName,
    declaration_agreed: false,
  };
}

/** Terms that must be filled in before a contract goes to the Super Admin. */
export function missingContractFields(contract: any): string[] {
  const required: [string, string][] = [
    ['organization_id', 'employer'],
    ['employee_name', 'employee name'],
    ['employee_address', 'employee address'],
    ['commencement_date', 'commencement date'],
    ['job_title', 'job title'],
    ['hours_per_week', 'hours per week'],
    ['salary_rate', 'pay rate'],
    ['place_of_work', 'place of work'],
    ['holiday_days', 'holiday days'],
  ];
  return required.filter(([key]) => !filled(contract?.[key])).map(([, label]) => label);
}

/** Two contracts waiting for approval that look like the same person. */
export function looksLikeSamePerson(a: any, b: any): boolean {
  if (a?.id && a.id === b?.id) return true;
  const clean = (value: unknown) => String(value || '').trim().toLowerCase();
  const [aFirst, aLast, bFirst, bLast] = [a?.first_name, a?.last_name, b?.first_name, b?.last_name].map(clean);
  // A blank name is "contained" in every name, so it must never count as a match.
  if (!aLast || !bLast) return false;
  if (aFirst && aFirst === bFirst && aLast === bLast) return true;
  const sameBranch = !!a?.branch?.name && a.branch.name === b?.branch?.name;
  return sameBranch && (aLast.includes(bLast) || bLast.includes(aLast));
}

/**
 * Forms and the contract keep their own copy of the employee's details. When a detail is corrected,
 * copies that still hold the old value follow; anything typed differently on purpose is left alone.
 * Returns null when nothing changes.
 */
export function carryCorrections(
  data: Record<string, any> | null | undefined,
  corrections: { keys: string[]; from: unknown; to: unknown }[],
): Record<string, any> | null {
  if (!data) return null;
  let next: Record<string, any> | null = null;
  for (const { keys, from, to } of corrections) {
    if (!filled(from) || !filled(to) || from === to) continue;
    for (const key of keys) {
      if (data[key] === from) next = { ...(next || data), [key]: to };
    }
  }
  return next;
}

export type ContractStage = 'rejected' | 'pending' | 'approved' | 'draft' | 'none';

/** Where someone's newest contract stands. */
export function contractStage(approvals: { status?: string | null; created_at?: string | null }[] | null | undefined): ContractStage {
  if (!approvals?.length) return 'none';
  if (approvals.some(a => a?.status === 'approved')) return 'approved';
  const newest = [...approvals].sort((a, b) => String(b?.created_at || '').localeCompare(String(a?.created_at || '')))[0];
  return (['rejected', 'pending', 'draft'] as const).find(s => s === newest?.status) || 'none';
}

export const ONBOARDING_STEP_NAMES = ['Basic Details', 'Application Form', 'Starter Checklist', 'Bank Details', 'Verification Docs', 'Contract'];

/** Typed text used inside an ILIKE search: % and _ must be matched as ordinary characters. */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, m => `\\${m}`);
