// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import {
  blankFormData, carryCorrections, contractStage, escapeLike, isFormComplete, looksLikeSamePerson, missingContractFields,
} from './onboardingRules';

const bank = {
  your_name: 'A B', telephone_number: '1', bank_name: 'X', bank_address: 'Y', sort_code: '00-00-00',
  account_number: '12345678', account_holder_name: 'A B', declaration_agreed: true,
};

describe('onboarding rules', () => {
  test('a draft is not a finished form', () => {
    expect(isFormComplete('bank_details', bank)).toBe(true);
    expect(isFormComplete('bank_details', { ...bank, declaration_agreed: false })).toBe(false);
    expect(isFormComplete('bank_details', { ...bank, account_number: ' ' })).toBe(false);
    expect(isFormComplete('bank_details', null)).toBe(false);
  });

  test('"No" is an answer, unanswered is not', () => {
    const form = {
      last_name: 'B', first_names: 'A', gender: 'male', date_of_birth: '2000-01-01', address: 'x', postcode: 'x',
      country: 'UK', employment_start_date: '2026-01-01', statement: 'B', declaration_agreed: true,
    };
    expect(isFormComplete('starter_checklist', { ...form, has_student_loan: false })).toBe(true);
    expect(isFormComplete('starter_checklist', { ...form, has_student_loan: null })).toBe(false);
  });

  test('a form nobody filled in never carries answers or a declaration', () => {
    const employee = { first_name: 'A', last_name: 'B' };
    for (const type of ['application_form', 'starter_checklist', 'bank_details'] as const) {
      const data = blankFormData(type, employee);
      expect(data.declaration_agreed).toBe(false);
      expect(isFormComplete(type, data)).toBe(false);
    }
    expect(blankFormData('starter_checklist', employee).statement).toBe('');
    expect(blankFormData('starter_checklist', employee).has_student_loan).toBeNull();
  });

  test('contract gaps are named', () => {
    const full = {
      organization_id: 'o', employee_name: 'A', employee_address: 'x', commencement_date: '2026-01-01', job_title: 'j',
      hours_per_week: '40', salary_rate: '12', place_of_work: 'p', holiday_days: '28',
    };
    expect(missingContractFields(full)).toEqual([]);
    expect(missingContractFields({ ...full, salary_rate: '', hours_per_week: ' ' })).toEqual(['hours per week', 'pay rate']);
  });

  test('a blank last name is not a duplicate of everyone', () => {
    const branch = { name: 'Hook' };
    expect(looksLikeSamePerson({ first_name: 'A', last_name: '', branch }, { first_name: 'C', last_name: 'Smith', branch })).toBe(false);
    expect(looksLikeSamePerson({ first_name: 'A', last_name: 'Smith', branch }, { first_name: 'C', last_name: 'smith', branch })).toBe(true);
    expect(looksLikeSamePerson({ first_name: 'A', last_name: 'Smith' }, { first_name: 'C', last_name: 'Smith' })).toBe(false);
  });

  test('corrections follow only where the old value is still there', () => {
    const fix = [{ keys: ['employee_name'], from: 'Jon', to: 'John' }];
    expect(carryCorrections({ employee_name: 'Jon', x: 1 }, fix)).toEqual({ employee_name: 'John', x: 1 });
    expect(carryCorrections({ employee_name: 'Jonathan' }, fix)).toBeNull();
    expect(carryCorrections({ a: '' }, [{ keys: ['a'], from: '', to: 'z' }])).toBeNull();
  });

  test('the newest contract decides the stage, but an approved one always counts', () => {
    expect(contractStage([])).toBe('none');
    expect(contractStage([{ status: 'pending', created_at: '2' }, { status: 'rejected', created_at: '1' }])).toBe('pending');
    expect(contractStage([{ status: 'draft', created_at: '2' }, { status: 'approved', created_at: '1' }])).toBe('approved');
  });

  test('search text is matched literally', () => {
    expect(escapeLike('a_b%')).toBe('a\\_b\\%');
  });
});
