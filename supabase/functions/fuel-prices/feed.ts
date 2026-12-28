// Pure helpers for the fuel-prices function (kept separate so they can be unit-tested).
//
// Data comes from the government's Fuel Finder API, in batches of 500:
//   /api/v1/pfs              one record per station: node_id, names, closed flags, location { address, city, latitude ... }
//   /api/v1/pfs/fuel-prices  one record per station: node_id, fuel_prices [{ fuel_type, price, price_last_updated }]

/** Price as pounds (1.339), pence (133.9, "0133.9") or tenths of a penny (1339) -> pence, or null if it is not a real pump price. */
export function toPence(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const v = parseFloat(String(raw).replace(/[£,\sp]/gi, ""));
  if (!Number.isFinite(v) || v <= 0) return null;
  let pence: number;
  if (v < 4) pence = v * 100;
  else if (v < 400) pence = v;
  else if (v < 4000) pence = v / 10;
  else return null;
  if (pence < 80 || pence > 400) return null;
  return Math.round(pence * 10) / 10;
}

export interface ApiStation {
  node_id?: string;
  trading_name?: string | null;
  brand_name?: string | null;
  temporary_closure?: boolean | null;
  permanent_closure?: boolean | null;
  location?: {
    address_line_1?: string | null;
    address_line_2?: string | null;
    city?: string | null;
    postcode?: string | null;
    latitude?: number | string | null;
    longitude?: number | string | null;
  } | null;
}

export interface ApiPrices {
  node_id?: string;
  fuel_prices?: Array<{ fuel_type?: string; price?: number | string | null; price_last_updated?: string | null }> | null;
}

export interface StationRow {
  id: string;
  brand: string | null;
  name: string | null;
  address: string | null;
  city: string | null;
  postcode: string | null;
  latitude: number;
  longitude: number;
  e10: number | null;
  e5: number | null;
  b7: number | null;
  source_updated_at: string | null;
  fetched_at: string;
}

/** The records of one reply: the API answers with a plain list, its documentation also shows { data: [...] }. */
export function recordsOf<T>(body: unknown): T[] | null {
  if (Array.isArray(body)) return body as T[];
  const data = (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : null;
}

/** The token of the sign-in reply, which is either { data: { access_token } } or { access_token }. */
export function tokenOf(body: unknown): string | null {
  const b = body as { access_token?: unknown; data?: { access_token?: unknown } } | null;
  const token = b?.data?.access_token ?? b?.access_token;
  return typeof token === "string" && token ? token : null;
}

/** The explanation inside an error reply. The API nests it differently from one error to the next. */
export function reasonOf(body: unknown): string | null {
  const found: string[] = [];
  const look = (v: unknown, depth: number) => {
    if (!v || typeof v !== "object" || depth > 4) return;
    for (const [key, value] of Object.entries(v)) {
      if (typeof value === "string" && /^(message|details|error|error_description)$/.test(key)) {
        if (value.trim() && !found.includes(value.trim())) found.push(value.trim());
      } else look(value, depth + 1);
    }
  };
  look(body, 0);
  return found.length ? found.join("; ").slice(0, 200) : null;
}

const text = (v: unknown) => String(v ?? "").trim() || null;

const toIso = (v: unknown): string | null => {
  const ms = Date.parse(String(v ?? ""));
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};

/** Newest usable price of each fuel type at one station. */
function pricesByType(record: ApiPrices): Map<string, { pence: number; at: string | null }> {
  const found = new Map<string, { pence: number; at: string | null }>();
  for (const p of record.fuel_prices || []) {
    const type = String(p?.fuel_type ?? "").trim().toUpperCase();
    const pence = toPence(p?.price);
    if (!type || pence === null) continue;
    const at = toIso(p.price_last_updated);
    const existing = found.get(type);
    if (!existing || (at ?? "") > (existing.at ?? "")) found.set(type, { pence, at });
  }
  return found;
}

/**
 * One row per open station that has a price for E10, E5 or diesel. Standard diesel is used, premium only where a
 * station sells no standard. `newest` is the latest price change in the feed.
 */
export function buildRows(
  stations: ApiStation[],
  prices: ApiPrices[],
  fetchedAt: string,
): { rows: StationRow[]; skipped: number; newest: string | null } {
  const pricesById = new Map<string, ApiPrices>();
  for (const p of prices) {
    if (!p?.node_id) continue;
    const same = pricesById.get(p.node_id);
    // A station can be sent twice: keep the prices of both
    pricesById.set(p.node_id, same ? { node_id: p.node_id, fuel_prices: [...(same.fuel_prices || []), ...(p.fuel_prices || [])] } : p);
  }

  const rows: StationRow[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  let newest: string | null = null;

  for (const s of stations) {
    const id = s?.node_id;
    if (!id || seen.has(id)) { skipped++; continue; }
    if (s.temporary_closure === true || s.permanent_closure === true) { skipped++; continue; }

    let lat = parseFloat(String(s.location?.latitude ?? ""));
    let lng = parseFloat(String(s.location?.longitude ?? ""));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) { skipped++; continue; }
    if (Math.abs(lat) < 10 && lng > 45) { const t = lat; lat = lng; lng = t; } // swapped
    if (lat < 49.5 || lat > 61.0 || lng < -8.8 || lng > 2.1) { skipped++; continue; }

    const byType = pricesByType(pricesById.get(id) || {});
    const e10 = byType.get("E10");
    const e5 = byType.get("E5");
    const b7 = byType.get("B7_STANDARD") || byType.get("B7") || byType.get("B7_PREMIUM");
    if (!e10 && !e5 && !b7) { skipped++; continue; }

    let updated: string | null = null;
    for (const p of [e10, e5, b7]) if (p?.at && (!updated || p.at > updated)) updated = p.at;
    // A wrong clock at a station must not show as a price from the future
    if (updated && updated <= fetchedAt && (!newest || updated > newest)) newest = updated;

    const postcode = text(s.location?.postcode)?.toUpperCase() ?? null;
    let address = [text(s.location?.address_line_1), text(s.location?.address_line_2)].filter(Boolean).join(", ") || null;
    // The address often already ends with the postcode; the app shows the postcode separately.
    if (address && postcode && address.toUpperCase().endsWith(postcode)) {
      address = address.slice(0, address.length - postcode.length).replace(/[,\s]+$/, "") || null;
    }

    seen.add(id);
    rows.push({
      id, brand: text(s.brand_name), name: text(s.trading_name), address, city: text(s.location?.city), postcode,
      latitude: lat, longitude: lng,
      e10: e10?.pence ?? null, e5: e5?.pence ?? null, b7: b7?.pence ?? null,
      source_updated_at: updated, fetched_at: fetchedAt,
    });
  }
  return { rows, skipped, newest };
}
