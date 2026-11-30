// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import {
  attachWeeklyExtras, emptyCoopTotals, parseCashRec, parseCoopFuelDetailed, parseFisCardStatement, resolveWeeklyExtras,
} from './coopFuelParser';

// Shapes copied from the client's real exports (values from the Culverstone August 2026 files).
const FIS = [
  'CustomerNumberPayer,SiteNumber,SettlementDate,TransactionDate,Acquirer,Brand,CardType,TransactionCount,LitresTotal,ValueTotal',
  '"432495","886874","02 Aug 2026","01 Aug 2026","","FASTFUEL","","1","210.53","370.32"',
  '"432495","886874","","","","UK FUELS","","1","70.32","123.69"',
  '"432495","886874","","","","UK FUELS ALLIED FUELS","","1","39.29","69.11"',
  '"432495","886874","","","","UK FUELS TRUCK ONE (R CARD)","","1","122.74","214.79"',
  '"432495","886874","","","AMEX","AMERICAN EXPRESS","CHARGE CARD","1","0.00","80.23"',
  '"432495","886874","","","AMEX","AMERICAN EXPRESS","CREDIT","8","0.00","994.43"',
  '"432495","886874","","","BMS","MASTERCARD","","58","0.00","3249.56"',
  '"432495","886874","","","BMS","VISA","DEBIT","43","0.00","6974.90"',
  '"432495","886874","","","PHH","ALLSTAR","CREDIT","1","278.01","489.02"',
  '"432495","886874","","","UK FUELS","EUROSHELL FUEL CARD","","1","44.38","78.06"',
  '"432495","886874","","","","TransactionDateTotal","","","",""',
  '"432495","886874","03 Aug 2026","02 Aug 2026","UK FUELS","BP FUEL CARD","","1","63.15","111.08"',
].join('\n');

const CASHREC_WEEK = [
  'Week: 28, 2026 (03/08/2026 - 09/08/2026)',
  '',
  'FUEL LITRES SOLD',
  '1,,DIESEL,,,,6986.66,,6057.88,,5999.90,,5964.43,,6463.59,,4147.82,,3819.72,,39440.00,,',
  '2,,UNLEADED,,,,8443.70,,7816.19,,8921.56,,8741.04,,8417.42,,6912.20,,6533.52,,55785.63,,',
  '3,,SUPER UNLEADED,,,,802.18,,560.20,,635.81,,796.15,,1030.74,,725.51,,738.32,,5288.91,,',
  ',,Fuel Litres Sold,,,,16232.54,,14434.27,,15557.27,,15501.62,,15911.75,,11785.53,,11091.56,,100514.54,,',
  '',
  'TENDERS',
].join('\n');

describe('weekly card statement', () => {
  const r = parseFisCardStatement(FIS);

  test('files each day by transaction date', () => {
    expect(r.byDate['2026-08-01'].total).toBeCloseTo(370.32 + 123.69 + 69.11 + 214.79 + 80.23 + 994.43 + 3249.56 + 6974.9 + 489.02 + 78.06, 2);
    expect(r.byDate['2026-08-02'].total).toBeCloseTo(111.08, 2);
  });

  test('groups brands like the client C.CARD sheet', () => {
    const b = r.byDate['2026-08-01'].brands;
    expect(b['Texaco/Fast Fuel']).toBeCloseTo(370.32, 2);
    expect(b['UK Fuel']).toBeCloseTo(407.59, 2); // UK Fuels + Allied + Truck One
    expect(b['Amex']).toBeCloseTo(1074.66, 2);
    expect(b['All Star']).toBeCloseTo(489.02, 2);
    expect(b['BP/Shell']).toBeCloseTo(78.06, 2); // Euroshell via the UK Fuels acquirer is still BP / Shell
    expect(b['Visa/Master']).toBeCloseTo(10224.46, 2);
    expect(r.byDate['2026-08-02'].brands['BP/Shell']).toBeCloseTo(111.08, 2);
  });
});

describe('cash reconciliation litres', () => {
  test('one value per day and per grade', () => {
    const c = parseCashRec(CASHREC_WEEK);
    expect(c.litres_by_date['2026-08-03']).toEqual({ diesel: 6986.66, unleaded: 8443.7, super: 802.18, total: 16232.54 });
    expect(c.litres_by_date['2026-08-09'].total).toBeCloseTo(11091.56, 2);
    expect(c.litres.total).toBeCloseTo(100514.54, 2);
  });
});

describe('weekly uploads are re-read from the stored file', () => {
  test('wrong litres saved by an older reader are replaced', async () => {
    const stale = { litres_by_date: { '2026-08-03': { diesel: 6986.66, unleaded: 21860.96, super: 2205.2, total: 31052.82 }, '2026-08-04': { diesel: 0, unleaded: 0, super: 0, total: 0 } } };
    const [u] = await resolveWeeklyExtras([{ sale_date: '2026-08-03', source_format: 'cashrec', parsed_totals: stale, raw_text: CASHREC_WEEK }]);
    expect(u.parsed_totals.litres_by_date['2026-08-03'].unleaded).toBeCloseTo(8443.7, 2);
    expect(u.parsed_totals.litres_by_date['2026-08-04'].total).toBeCloseTo(14434.27, 2);
  });

  test('a card statement saved as one weekly lump is spread over its days', async () => {
    const [u] = await resolveWeeklyExtras([{ sale_date: '2026-08-01', source_format: 'fiscard', parsed_totals: { week_totals: { total: 1 } }, raw_text: FIS }]);
    expect(Object.keys(u.parsed_totals.by_date).sort()).toEqual(['2026-08-01', '2026-08-02']);
  });

  test('an unreadable file keeps the saved figures', async () => {
    const saved = { litres_by_date: { '2026-08-03': { diesel: 1, unleaded: 2, super: 3, total: 6 } } };
    const [u] = await resolveWeeklyExtras([{ sale_date: '2026-08-03', source_format: 'cashrec', parsed_totals: saved, raw_text: 'nothing useful' }]);
    expect(u.parsed_totals).toEqual(saved);
  });
});

describe('one store never borrows another store\'s figures', () => {
  test('a day without its own card file stays empty', () => {
    const row = (branch_id: string) => ({
      branch_id, sale_date: '2026-08-01', invoice_number: 'x', branch_name: branch_id, contact_name: '', reference: '',
      totals: emptyCoopTotals(),
    });
    const out = attachWeeklyExtras([row('culverstone'), row('southwater')], [
      { branch_id: 'culverstone', sale_date: '2026-08-01', source_format: 'fiscard', parsed_totals: {}, raw_text: FIS },
    ]);
    expect(out[0].totals.card_brands?.['Amex']).toBeCloseTo(1074.66, 2);
    expect(out[1].totals.card_brands).toEqual({});
    expect(out[1].totals.visa_mc).toBe(0);
  });
});

describe('Southwater grocery rule (Department VAT report, 01/08/2026)', () => {
  // label, qty0, amt0, vat0, qty20, amt20, vat20, qty5, amt5, vat5
  const DEPT = [
    'BAKERY - (7),85,134.36,0.00,0,0.00,0.00,0,0.00,0.00',
    'CAR CARE - (62),0,0.00,0.00,14,109.82,18.30,0,0.00,0.00',
    'CONCESSION 1 - (86),2,5.70,0.00,19,60.42,10.07,0,0.00,0.00',
    'DELICATESSEN - (40),61,145.95,0.00,0,0.00,0.00,0,0.00,0.00',
    'DEPT 028 - (28),3,3.30,0.00,0,0.00,0.00,0,0.00,0.00',
    'FRANCHISE LOCAL - (67),62,134.30,0.00,86,406.71,67.78,0,0.00,0.00',
    'FROZEN - (20),29,64.42,0.00,59,169.48,28.24,0,0.00,0.00',
    'FRUIT & VEGETABLES - (35),198,240.30,0.00,15,105.75,17.62,0,0.00,0.00',
    'GROCERY 1 - (1),3,5.00,0.00,85,295.58,49.26,0,0.00,0.00',
    'GROCERY 2 - (2),77,164.38,0.00,0,0.00,0.00,0,0.00,0.00',
    'GROCERY 3 - (3),59,114.05,0.00,385,631.16,105.19,0,0.00,0.00',
    'GROCERY NONFOOD - (45),0,0.00,0.00,1,7.15,1.19,0,0.00,0.00',
    'INSTORE BKRY - (8),170,283.89,0.00,3,7.50,1.25,0,0.00,0.00',
    'MEAT & POULTRY - (30),51,140.50,0.00,0,0.00,0.00,0,0.00,0.00',
    'PROVISIONS DAIRY - (25),214,414.98,0.00,36,96.54,16.09,0,0.00,0.00',
    'PROVISIONS PREPARED - (26),101,251.57,0.00,0,0.00,0.00,0,0.00,0.00',
    'SEASONAL - (83),0,0.00,0.00,6,28.86,4.81,0,0.00,0.00',
    'SOFT BEVERAGES - (52),1,3.25,0.00,459,889.88,148.31,0,0.00,0.00',
    'STORE EXPENSES - (75),0,0.00,0.00,78,19.60,3.26,0,0.00,0.00',
  ].join('\n');

  test('Grocery 3 at 20% moves to Grocery Zero; Franchise Local stays in Grocery Std', () => {
    const t = parseCoopFuelDetailed({ deptVat: DEPT }, { southwater: true }).totals;
    expect(t.GS).toBeCloseTo(1307.41, 2);
    expect(t.GZ).toBeCloseTo(2737.11, 2);
  });

  test('other stores keep Grocery 3 at 20% in Grocery Std', () => {
    const t = parseCoopFuelDetailed({ deptVat: DEPT }, { southwater: false }).totals;
    expect(t.GS).toBeCloseTo(1307.41 + 631.16, 2);
    expect(t.GZ).toBeCloseTo(2737.11 - 631.16, 2);
  });
});
