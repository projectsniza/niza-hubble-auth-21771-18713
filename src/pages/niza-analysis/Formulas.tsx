import { Card } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Calculator } from 'lucide-react';

interface FormulaRow { field: string; formula: string; source: string; }
interface FormulaGroup { tab: string; description: string; rows: FormulaRow[]; }

// Every row below describes what src/lib/coopFuelParser.ts actually does (keep the two in step).
const GROCERY_FAMILY = 'GROCERY 1/2/3, GROCERY NONFOOD, FROZEN, PROVISIONS DAIRY / PREPARED, BAKERY, INSTORE BKRY, FRUIT & VEGETABLES, MEAT & POULTRY, DELICATESSEN, CAR CARE, CONCESSION, SEASONAL, STORE EXPENSES, FRANCHISE LOCAL, LOCAL PRODUCTS, PHONECARDS, DEPT nnn';

const GROUPS: FormulaGroup[] = [
  {
    tab: 'SALE',
    description: 'Daily net sales by department, with fuel litres first. All amounts are net of VAT (paperwork-matched).',
    rows: [
      { field: 'Fuel Sold Litres', formula: 'Diesel + Unleaded + Super Unleaded litres for that day, from the "FUEL LITRES SOLD" block of the weekly Cash Reconciliation. Never taken from the Department VAT report: a day with no Cash Reconciliation shows 0.', source: 'Cash Reconciliation (only)' },
      { field: 'Diesel / Unleaded / Super Unleaded Litres', formula: 'Each grade row (DIESEL, UNLEADED, SUPER UNLEADED) has one column per weekday, Monday → Sunday. Column 1 = Monday of the week in the file title "(dd/mm/yyyy - dd/mm/yyyy)". A part-week file (e.g. 01.08 – 02.08) fills only the days it covers.', source: 'Cash Reconciliation' },
      { field: 'Fuel', formula: 'FUEL department amount @ 20%', source: 'Department VAT' },
      { field: 'Tobacco', formula: 'Amount @ 20% where department is CIGARETTES / TOBACCO (any 0% part goes to Grocery Zero)', source: 'Department VAT' },
      { field: 'Drinks', formula: 'Amount @ 20% where department is SOFT BEVERAGES / SOFT DRINKS / DRINKS (any 0% part goes to Grocery Zero)', source: 'Department VAT' },
      { field: 'Alcohol', formula: 'Amount @ 20% where department is BEVERAGES (licensed range), ALCOHOL, WINE, SPIRIT, BEER, CIDER, OFF LICENCE or BWS (any 0% part goes to Grocery Zero)', source: 'Department VAT (kept apart from Drinks)' },
      { field: 'Grocery Std', formula: `Amount @ 20% of the grocery family: ${GROCERY_FAMILY}. Southwater only: GROCERY 3 is left out (see Grocery Zero). FRANCHISE LOCAL always stays here.`, source: 'Department VAT' },
      { field: 'Grocery Zero', formula: 'Amount @ 0% of the grocery family + 0% part of Tobacco / Drinks / Alcohol. Southwater only: + GROCERY 3 at 20% (and its 0%), moved out of Grocery Std.', source: 'Department VAT' },
      { field: 'Domestic 5%', formula: 'Amount @ 5% of every mapped department', source: 'Department VAT' },
      { field: 'Newspapers', formula: 'NEWSPAPERS / MAGAZINES amount @ 0%', source: 'Department VAT' },
      { field: 'Newspapers 20%', formula: 'NEWSPAPERS / MAGAZINES amount @ 20% (gaming cards sold through the newspapers department)', source: 'Department VAT' },
      { field: 'Vending (Culverstone mode)', formula: 'VENDING department amount (if any) + FUEL department amount @ 0% (the extra zero-rated fuel is vending)', source: 'Department VAT' },
      { field: 'Vending (Houndsmills mode)', formula: 'max(0, FUEL department amount @ 0% − Car Wash) — the 0% fuel amount is Car Wash + Vending together', source: 'Department VAT + X-Read' },
      { field: 'Car Wash', formula: 'CAR WASH / JET WASH department amount if the Department VAT report has one; otherwise the sum of every X-Read line starting CAR WASH, CRA WASH (till typo) or JET WASH', source: 'Department VAT or X-Read (TXT1)' },
      { field: 'Nat Lottery', formula: 'X-Read "Lottery" line, last figure (not Prizes / Payouts / Commission); else "National Lottery". The Department VAT National Lottery row is ignored.', source: 'X-Read (TXT1)' },
      { field: 'Scratchcards', formula: 'X-Read "Scratchcards" line (not Prizes / Payouts / Commission); else "Instant Lottery"', source: 'X-Read (TXT1)' },
      { field: 'Paypoint', formula: 'X-Read "Paypoint" line', source: 'X-Read (TXT1)' },
      { field: 'Payzone', formula: 'X-Read "Payzone" line', source: 'X-Read (TXT1)' },
      { field: 'Lotto Payouts', formula: '−|X-Read "Lotto Prizes"| − |X-Read "Scratchcard Prizes"|', source: 'X-Read (TXT1)' },
      { field: 'Net 0% / Net 20% / VAT 20% / Net 5% / VAT 5%', formula: 'Summed straight from the Department VAT columns of every department row', source: 'Department VAT' },
      { field: 'TOTAL row', formula: 'SUM() live Excel formula per column', source: 'Workbook formula' },
    ],
  },
  {
    tab: 'C.CARD',
    description: 'Card takings per day, one column per card brand, from the weekly card settlement report.',
    rows: [
      { field: 'Date', formula: 'TransactionDate of the settlement row (not the SettlementDate). Rows without a date belong to the last dated row above. TransactionDateTotal / SettlementDateTotal lines are skipped.', source: 'Weekly Card Report' },
      { field: 'Amount', formula: 'ValueTotal of each brand row', source: 'Weekly Card Report' },
      { field: 'Visa/Master (VAC)', formula: 'Brand MASTERCARD / VISA / MAESTRO, debit and credit', source: 'Weekly Card Report' },
      { field: 'All Star', formula: 'Brand ALLSTAR', source: 'Weekly Card Report' },
      { field: 'Amex', formula: 'Brand AMERICAN EXPRESS (charge card and credit)', source: 'Weekly Card Report' },
      { field: 'UK Fuel', formula: 'Brand UK FUELS, UK FUELS ALLIED FUELS, UK FUELS TRUCK ONE (R CARD)', source: 'Weekly Card Report' },
      { field: 'Key Fuels', formula: 'Brand KEY FUELS', source: 'Weekly Card Report' },
      { field: 'BP/Shell', formula: 'Brand BP FUEL CARD, EUROSHELL FUEL CARD, SHELL, ROUTEX — decided by the Brand column, even though they arrive through the UK FUELS acquirer', source: 'Weekly Card Report' },
      { field: 'Texaco/Fast Fuel', formula: 'Brand FASTFUEL / TEXACO', source: 'Weekly Card Report' },
      { field: 'Other brands', formula: 'Any card type not listed above gets its own column automatically', source: 'Weekly Card Report' },
      { field: 'No weekly card report for the day', formula: "Falls back to that day's X-Read tenders: Visa/Mastercard → Visa/Master, Amex → Amex, fuel cards → All Star. Replaced as soon as the weekly report is uploaded.", source: 'X-Read (until the card report arrives)' },
      { field: 'TOTAL (per day)', formula: 'SUM(first brand column : last brand column)', source: 'Workbook formula' },
      { field: 'TOTAL row', formula: 'SUM() per brand column', source: 'Workbook formula' },
    ],
  },
  {
    tab: 'CASH SUM1',
    description: 'Daily cash summary. Every cell is a live Excel formula off SALE and C.CARD, so edits recalculate.',
    rows: [
      { field: 'Shop Sales', formula: 'SUM(SALE!Tobacco : SALE!Newspapers 20%)', source: 'SALE tab' },
      { field: 'Carwash', formula: 'SALE!Car Wash', source: 'SALE tab' },
      { field: 'Vending Machines', formula: 'SALE!Vending (branch-mode aware)', source: 'SALE tab' },
      { field: 'Payzone', formula: 'SALE!Payzone', source: 'SALE tab' },
      { field: 'Fuel Sales', formula: 'SALE!Fuel', source: 'SALE tab' },
      { field: 'Lotto Sales', formula: 'SALE!Nat Lottery + SALE!Scratchcards', source: 'SALE tab' },
      { field: 'Lotto Prize', formula: '−ABS(SALE!Lotto Payouts)', source: 'SALE tab' },
      { field: 'Credit Card Sales', formula: 'C.CARD!TOTAL for the same day', source: 'C.CARD tab' },
      { field: 'Cash need to Deposit', formula: 'Shop + Carwash + Vending + Payzone + Fuel + Lotto Sales + Lotto Prize − Credit Card Sales', source: 'Workbook formula' },
      { field: 'Account Customers', formula: '0 (manual entry; never left blank)', source: 'Manual' },
      { field: 'Vouchers Income', formula: 'X-Read "Coupon" + "Gift Voucher" lines', source: 'X-Read' },
      { field: 'Drive Off', formula: 'X-Read "Drive Off" value, sign exactly as printed on the day report', source: 'X-Read' },
      { field: 'Customer Accounts', formula: 'X-Read "Customer Account" line', source: 'X-Read' },
      { field: 'Misc. Expence', formula: '|X-Read "Payouts" line|', source: 'X-Read' },
      { field: 'Products for Resale', formula: '0 (entered by the branch)', source: 'Manual' },
      { field: 'Total Banking', formula: 'X-Read "Cash Lifts"', source: 'X-Read' },
      { field: 'Closing Cash Bal.', formula: 'Cash need to Deposit − Account Customers − Vouchers − Drive Off − Customer Accounts − Misc. Expence − Products for Resale − Total Banking', source: 'Workbook formula' },
      { field: 'Actual Cash Short/Excess as per Day Report', formula: '−(X-Read "Cash in Drawer") — an excess prints negative, so the sign is inverted', source: 'X-Read' },
      { field: 'Net Differences', formula: 'Closing Cash Bal. − Actual Cash Short/Excess (should be nil)', source: 'Workbook formula' },
    ],
  },
  {
    tab: 'Weekly files (Cash Reconciliation & Card Report)',
    description: 'How the two weekly uploads reach the daily rows.',
    rows: [
      { field: 'Always re-read', formula: 'Every time Xero Export or Live Preview opens, each weekly file is read again from the stored upload with the current rules, and the corrected figures are saved back. A file that cannot be read keeps its saved figures.', source: 'Stored upload' },
      { field: 'Matching to days', formula: 'Litres and card amounts are matched to the daily row with the same store and the same date.', source: 'Daily uploads' },
      { field: 'Store separation', formula: "A store only ever uses its own weekly files. In an all-stores export, a store without a file for that day shows 0 — never another store's figures.", source: 'Store on the upload' },
      { field: 'Date window', formula: 'Weekly files up to 14 days either side of the chosen period are read, so weeks crossing a month end are complete.', source: 'Xero Export / Live Preview' },
    ],
  },
  {
    tab: 'Store rules',
    description: 'Rules that apply to one store only.',
    rows: [
      { field: 'Southwater', formula: 'GROCERY 3 – (3) at 20% is removed from Grocery Std and added to Grocery Zero. FRANCHISE LOCAL – (67) is kept in Grocery Std.', source: 'Branch name contains "Southwater"' },
      { field: 'Houndsmills', formula: 'Vending = FUEL @ 0% − Car Wash (Houndsmills vending mode)', source: 'Branch vending mode, or name contains "Hound"' },
      { field: 'Every other store', formula: 'Vending = FUEL @ 0% (+ any VENDING department) — Culverstone vending mode', source: 'Default' },
    ],
  },
  {
    tab: 'OBJECTIVE',
    description: 'Management notes tab. All cells manually entered by the branch/HR.',
    rows: [],
  },
  {
    tab: 'Removed tabs',
    description: 'SHIFT SHEET, COUNTING, DIPS, P & L, BANK, STOCK CONT, Week Wages, HOURS & WAGES and comp statement were removed by client request. Open Balance, Other Income and Details columns were also dropped.',
    rows: [],
  },
  {
    tab: 'C.PURCH / PURCHASE / EXPENSES',
    description: 'Populated from `niza_invoices` filtered by invoice_date range and by source/payment_method (credit purchases vs generic purchases vs expenses).',
    rows: [
      { field: 'Date', formula: 'niza_invoices.invoice_date', source: 'Invoice extract (email agent or manual)' },
      { field: 'Supplier', formula: 'niza_invoices.supplier', source: 'Invoice extract' },
      { field: 'Invoice No', formula: 'niza_invoices.invoice_number', source: 'Invoice extract' },
      { field: 'Category', formula: 'niza_invoices.category', source: 'Invoice extract' },
      { field: 'Net/VAT/Gross', formula: 'Direct copy from niza_invoices', source: 'Invoice extract' },
    ],
  },
];


export default function Formulas() {
  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6 flex items-center gap-3">
        <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Calculator className="h-5 w-5" /></span>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Formulas &amp; Calculations</h1>
          <p className="text-sm text-muted-foreground">Every output cell explained — where it comes from and how it's calculated.</p>
        </div>
      </div>

      <Accordion type="multiple" defaultValue={GROUPS.map(g => g.tab)}>
        {GROUPS.map(g => (
          <AccordionItem key={g.tab} value={g.tab}>
            <AccordionTrigger>
              <div className="text-left">
                <div className="font-semibold">{g.tab}</div>
                <div className="text-xs text-muted-foreground">{g.description}</div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              {g.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">No automated fields on this tab.</p>
              ) : (
                <Card className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-xs uppercase text-muted-foreground">
                        <th className="text-left p-2">Field</th>
                        <th className="text-left p-2">Formula</th>
                        <th className="text-left p-2">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.rows.map((r, i) => (
                        <tr key={i} className="border-b hover:bg-muted/30 align-top">
                          <td className="p-2 font-medium whitespace-nowrap">{r.field}</td>
                          <td className="p-2 font-mono text-xs">{r.formula}</td>
                          <td className="p-2 text-xs text-muted-foreground">{r.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
