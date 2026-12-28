/** Reads the bulk employee upload file. No database access here, so it can be tested on its own. */

export interface ParsedEmployee {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  job_title?: string;
  department?: string;
  date_of_birth?: string;
  join_date?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
}

/** Split CSV text into rows. Commas, quotes and line breaks inside "quoted" cells belong to the cell. */
function csvRows(text: string): { line: number; cells: string[] }[] {
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let startLine = 1;
  const endRow = () => {
    cells.push(cell.trim());
    if (cells.some(Boolean)) rows.push({ line: startLine, cells });
    cells = [];
    cell = '';
  };
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '\n') line++;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && cell.trim() === '') { cell = ''; quoted = true; }
    else if (char === ',') { cells.push(cell.trim()); cell = ''; }
    else if (char === '\n') { endRow(); startLine = line; }
    else cell += char;
  }
  endRow();
  return rows;
}

/** 2024-01-31 or 31/01/2024 (day first) as 2024-01-31; null when it is not a real date. */
export function readCsvDate(value: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  const uk = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  const parts = iso ? [iso[1], iso[2], iso[3]] : uk ? [uk[3], uk[2], uk[1]] : null;
  if (!parts) return null;
  const result = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
  const date = new Date(`${result}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(result) ? result : null;
}

/** The people in the file, and a plain reason for every row that cannot be imported. */
export function parseEmployeeCsv(text: string): { employees: ParsedEmployee[]; problems: string[] } {
  const [header, ...rows] = csvRows(text);
  const problems: string[] = [];
  const employees: ParsedEmployee[] = [];
  if (!header) return { employees, problems };
  const names = header.cells.map(name => name.toLowerCase().replace(/\s+/g, '_'));
  const seen = new Set<string>();

  for (const { line, cells } of rows) {
    const row: Record<string, string> = {};
    names.forEach((name, index) => { if (cells[index]) row[name] = cells[index]; });
    const label = `Row ${line}${row.first_name ? ` (${[row.first_name, row.last_name].filter(Boolean).join(' ')})` : ''}`;

    const missing = ['first_name', 'last_name', 'email'].filter(key => !row[key]);
    if (missing.length) { problems.push(`${label}: ${missing.join(', ').replace(/_/g, ' ')} missing`); continue; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) { problems.push(`${label}: "${row.email}" is not a valid email`); continue; }
    const email = row.email.toLowerCase();
    if (seen.has(email)) { problems.push(`${label}: ${row.email} is in the file more than once`); continue; }

    const badDate = ['date_of_birth', 'join_date'].find(key => row[key] && !readCsvDate(row[key]));
    if (badDate) { problems.push(`${label}: ${badDate.replace(/_/g, ' ')} "${row[badDate]}" is not a date (use DD/MM/YYYY)`); continue; }
    for (const key of ['date_of_birth', 'join_date']) if (row[key]) row[key] = readCsvDate(row[key])!;

    seen.add(email);
    employees.push(row as unknown as ParsedEmployee);
  }
  return { employees, problems };
}
