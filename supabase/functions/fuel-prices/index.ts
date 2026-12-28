// UK fuel prices endpoint (Super Admin, or a login whose custom role has "Niza Fuel" switched on).
//
//   POST { action: "search", query?: "LS1 4AP" | "Leeds", lat?: 53.8, lng?: -1.55,
//          radius_km?: 10, fuel?: "e10"|"e5"|"b7", limit?: 20, sort?: "distance"|"price" }
//   POST { action: "overview", fuel?: "e10"|"e5"|"b7" }   market numbers for the Charts tab
//   POST { action: "status" }
//   POST { action: "sync" }                    fetch the prices again, unless that was done in the last 10 minutes
//   POST { action: "refresh", force?: true }   fetch the prices now
//   ("sync" and "refresh" are Super Admin only, or the x-cron-secret header for a scheduler)
//
// Data: the government's Fuel Finder API (stations report a price change within 30 minutes).
//   It answers only from inside the UK, so this function must run in London: callers add
//   ?forceFunctionRegion=eu-west-2 to the address. It allows one request at a time.
//
// Searches ALWAYS answer straight away from the saved copy in fuel_stations. When that copy is over 30 minutes old
// a search starts an update in the background.
// New data REPLACES the saved copy: stations that are gone are deleted and no history is kept.
//
// Required secrets:  FUEL_FINDER_CLIENT_ID, FUEL_FINDER_CLIENT_SECRET (from the Fuel Finder developer portal)
// Optional secret:   FUEL_CRON_SECRET (lets a scheduler call "sync" / "refresh" without a user login)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildRows, reasonOf, recordsOf, tokenOf, type ApiPrices, type ApiStation } from "./feed.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const CHECK_EVERY_MS = 30 * MINUTE_MS;     // a search starts a background update at most this often
const MIN_GAP_MS = 10 * MINUTE_MS;         // "sync" does nothing when the prices were fetched this recently
const RUN_TIMEOUT_MS = 10 * MINUTE_MS;     // an update still marked "running" after this has died
const OLD_DATA_WARNING_MS = 24 * HOUR_MS;  // warn when the saved copy is older than this

const API = "https://www.fuel-finder.service.gov.uk/api/v1";
const REQUEST_GAP_MS = 1000;               // pause between requests, to stay within the API's limit
const MAX_BATCHES = 60;                    // 500 stations each; far more than exist, only stops an endless loop
const MIN_ROWS_TO_REPLACE = 1000;          // fewer stations than this is treated as a broken download

// Supabase's background-task hook: lets a request finish while a download carries on.
// deno-lint-ignore no-explicit-any
declare const EdgeRuntime: any;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });
}

// ---------------------------------------------------------------------------
// The Fuel Finder API
// ---------------------------------------------------------------------------
const clientId = () => (Deno.env.get("FUEL_FINDER_CLIENT_ID") || "").trim();
const clientSecret = () => (Deno.env.get("FUEL_FINDER_CLIENT_SECRET") || "").trim();
const isConfigured = () => !!clientId() && !!clientSecret();

const BASE_HEADERS = { "User-Agent": "fuel-price-client/1.0", Accept: "application/json" };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url: string, init: RequestInit, ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    return { status: res.status, retryAfter: Number(res.headers.get("retry-after")) || 0, text: await res.text() };
  } finally {
    clearTimeout(timer);
  }
}

/** One request, tried again when the API is busy. The body is null when it is not JSON. */
async function request(url: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
  for (let attempt = 0; ; attempt++) {
    let reply: Awaited<ReturnType<typeof fetchWithTimeout>> | null = null;
    try {
      reply = await fetchWithTimeout(url, init, 30_000);
    } catch {
      if (attempt >= 2) throw new Error("The Fuel Finder service did not answer in time.");
    }
    if (reply && ((reply.status !== 429 && reply.status < 500) || attempt >= 2)) {
      let body: unknown = null;
      try { body = JSON.parse(reply.text); } catch { /* e.g. an empty refusal */ }
      return { status: reply.status, body };
    }
    await pause(Math.min(Math.max((reply?.retryAfter || 0) * 1000, 3000 * (attempt + 1)), 20_000));
  }
}

function refusal(status: number, body: unknown, what: string): Error {
  // The network in front of the API answers visitors from outside the UK with an empty 403
  if (status === 403 && body === null) {
    return new Error(`Fuel Finder refused the connection. It only answers from the UK, and this ran in ${Deno.env.get("SB_REGION") || "an unknown region"}.`);
  }
  const reason = reasonOf(body);
  return new Error(`Fuel Finder could not ${what} (HTTP ${status}${reason ? `: ${reason}` : ""}).`);
}

async function getToken(): Promise<string> {
  if (!isConfigured()) {
    throw new Error("The Fuel Finder keys are not set. Add FUEL_FINDER_CLIENT_ID and FUEL_FINDER_CLIENT_SECRET in Supabase (Edge Functions, Secrets).");
  }
  const { status, body } = await request(`${API}/oauth/generate_access_token`, {
    method: "POST",
    headers: { ...BASE_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId(), client_secret: clientSecret() }),
  });
  const token = status >= 200 && status < 300 ? tokenOf(body) : null;
  if (!token) throw refusal(status, body, "sign in with the saved keys");
  return token;
}

/** Every record of one list. The batch after the last one is a 404 or an empty list. */
async function readAll<T>(path: string, token: string, what: string): Promise<T[]> {
  const all: T[] = [];
  for (let batch = 1; batch <= MAX_BATCHES; batch++) {
    await pause(REQUEST_GAP_MS);
    const { status, body } = await request(`${API}${path}?batch-number=${batch}`, {
      headers: { ...BASE_HEADERS, Authorization: `Bearer ${token}` },
    });
    if (status === 404 && batch > 1) return all;
    const records = status === 200 ? recordsOf<T>(body) : null;
    if (!records) throw refusal(status, body, `send the ${what} (part ${batch})`);
    if (records.length === 0) return all;
    for (const record of records) all.push(record);
  }
  throw new Error(`Fuel Finder sent more ${what} than expected, so the saved data was left as it was.`);
}

// ---------------------------------------------------------------------------
// Saved copy
// ---------------------------------------------------------------------------
// deno-lint-ignore no-explicit-any
async function refreshCache(admin: any) {
  const runStart = new Date().toISOString();

  // Claim the run in one step, so two people searching together never start two downloads
  const { data: claimed, error: claimError } = await admin.from("fuel_price_sync")
    .update({ status: "running", last_attempt_at: runStart, last_checked_at: runStart, source_url: API })
    .eq("id", 1)
    .or(`status.neq.running,last_attempt_at.is.null,last_attempt_at.lt.${new Date(Date.now() - RUN_TIMEOUT_MS).toISOString()}`)
    .select("row_count");
  if (claimError) throw new Error("Starting the update failed: " + claimError.message);
  if (!claimed || claimed.length === 0) return { changed: false, reason: "An update is already running" };

  try {
    const token = await getToken();
    const stations = await readAll<ApiStation>("/pfs", token, "stations");
    const prices = await readAll<ApiPrices>("/pfs/fuel-prices", token, "prices");
    const { rows, skipped, newest } = buildRows(stations, prices, runStart);

    // A half-empty answer must not wipe good data
    const fewest = Math.max(MIN_ROWS_TO_REPLACE, Math.floor((claimed[0].row_count ?? 0) / 2));
    if (rows.length < fewest) {
      throw new Error(`Only ${rows.length} stations with a price were received, so the saved data was left as it was.`);
    }

    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin.from("fuel_stations").upsert(rows.slice(i, i + 500), { onConflict: "id" });
      if (error) throw new Error("Saving stations failed: " + error.message);
    }
    // Stations no longer in the feed (closed, or stopped reporting) are removed.
    const { error: delError } = await admin.from("fuel_stations").delete().lt("fetched_at", runStart);
    if (delError) throw new Error("Cleaning old stations failed: " + delError.message);

    const { error: doneError } = await admin.from("fuel_price_sync").update({
      status: "ok", last_fetched_at: runStart, row_count: rows.length, skipped_count: skipped, error: null,
      source_version: "fuel-finder", source_published_at: newest,
    }).eq("id", 1);
    if (doneError) throw new Error("Recording the update failed: " + doneError.message);
    return { changed: true, rows: rows.length, skipped };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from("fuel_price_sync").update({ status: "error", error: message }).eq("id", 1);
    throw new Error(message);
  }
}

/** Fetch again, unless the official prices were already fetched a few minutes ago. */
// deno-lint-ignore no-explicit-any
async function syncIfDue(admin: any, force: boolean) {
  const { data: sync } = await admin.from("fuel_price_sync").select("*").eq("id", 1).maybeSingle();
  const age = sync?.last_fetched_at ? Date.now() - new Date(sync.last_fetched_at).getTime() : Infinity;
  if (!force && sync?.source_version === "fuel-finder" && sync.status === "ok" && age < MIN_GAP_MS) {
    return { changed: false, reason: "The prices were updated less than 10 minutes ago" };
  }
  return await refreshCache(admin);
}

/**
 * Get ready to answer a search. Searches never wait for a download, except the very first one ever
 * (there is nothing saved to show yet). Otherwise an update starts in the background when one is due.
 */
// deno-lint-ignore no-explicit-any
async function prepareCache(admin: any) {
  const { data: sync } = await admin.from("fuel_price_sync").select("*").eq("id", 1).maybeSingle();
  const hasData = (sync?.row_count ?? 0) > 0;

  if (!hasData) {
    // First run only; throws a clear error if it cannot download
    const first = await refreshCache(admin);
    if (!first.changed) throw new Error("The prices are being loaded for the first time. Try again in two minutes.");
    return { stale: false, warning: null as string | null, refreshing: false };
  }

  const checkedAgo = Date.now() - new Date(sync?.last_checked_at ?? 0).getTime();
  let refreshing = false;
  const stuck = Date.now() - new Date(sync?.last_attempt_at ?? 0).getTime() > RUN_TIMEOUT_MS;
  if (checkedAgo > CHECK_EVERY_MS && (sync?.status !== "running" || stuck)) {
    const task = syncIfDue(admin, false).catch((e) => console.error("background sync failed:", e instanceof Error ? e.message : e));
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(task);
    refreshing = true;
  }

  const age = sync?.last_fetched_at ? Date.now() - new Date(sync.last_fetched_at).getTime() : Infinity;
  const warning = age > OLD_DATA_WARNING_MS
    ? "The saved prices are more than a day old" + (sync?.error ? `. The last update failed: ${sync.error}` : ".")
    : null;
  return { stale: !!warning, warning, refreshing };
}

// ---------------------------------------------------------------------------
// Place -> coordinates (postcodes.io is free and needs no key)
// ---------------------------------------------------------------------------
const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
const OUTCODE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;

async function getJson(url: string) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return null;
  return await res.json();
}

// deno-lint-ignore no-explicit-any
async function geocode(admin: any, query: string): Promise<{ lat: number; lng: number; label: string }> {
  const q = query.trim();
  if (!q) throw new Error("Enter a postcode, a city, or latitude and longitude");

  if (FULL_POSTCODE.test(q)) {
    const compact = q.replace(/\s+/g, "").toUpperCase();
    const body = await getJson(`https://api.postcodes.io/postcodes/${encodeURIComponent(compact)}`);
    const r = body?.result;
    if (r?.latitude && r?.longitude) {
      return { lat: r.latitude, lng: r.longitude, label: `${r.postcode}${r.admin_district ? ", " + r.admin_district : ""}` };
    }
    throw new Error(`Postcode "${q.toUpperCase()}" was not found`);
  }
  if (OUTCODE.test(q)) {
    const body = await getJson(`https://api.postcodes.io/outcodes/${encodeURIComponent(q.toUpperCase())}`);
    const r = body?.result;
    if (r?.latitude && r?.longitude) return { lat: r.latitude, lng: r.longitude, label: r.outcode };
  }

  // A city or town name.
  const places = await getJson(`https://api.postcodes.io/places?q=${encodeURIComponent(q)}&limit=10`);
  // deno-lint-ignore no-explicit-any
  const list: any[] = (places?.result || []).filter((p: any) => p.latitude && p.longitude);
  // deno-lint-ignore no-explicit-any
  const best = list.find((p: any) => /city|town/i.test(p.local_type || "")) || list[0];
  if (best) {
    return { lat: best.latitude, lng: best.longitude, label: `${best.name_1}${best.county_unitary ? ", " + best.county_unitary : ""}` };
  }

  // Last resort: the middle of the stations we hold for that city.
  const { data } = await admin.from("fuel_stations").select("latitude, longitude").ilike("city", q).limit(500);
  if (data && data.length > 0) {
    // deno-lint-ignore no-explicit-any
    const lat = data.reduce((a: number, s: any) => a + s.latitude, 0) / data.length;
    // deno-lint-ignore no-explicit-any
    const lng = data.reduce((a: number, s: any) => a + s.longitude, 0) / data.length;
    return { lat, lng, label: q };
  }
  throw new Error(`Could not find "${q}". Try a postcode or a nearby town.`);
}

// ---------------------------------------------------------------------------
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Missing environment configuration");

    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = body.action || "search";

    // Who is calling: a scheduler holding the cron secret (sync / refresh only), or a signed-in person who may use
    // Niza Fuel (Super Admin, or a custom role with "Niza Fuel" switched on). Refreshing the data is Super Admin only.
    const cronSecret = Deno.env.get("FUEL_CRON_SECRET");
    const isCron = !!cronSecret && req.headers.get("x-cron-secret") === cronSecret && (action === "refresh" || action === "sync");
    if (!isCron) {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) throw new Error("Missing authorization header");
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: userError } = await userClient.auth.getUser();
      if (userError || !user) throw new Error("Unauthorized");

      const { data: allowed, error: accessError } = await admin.rpc("fuel_access_for", { p_user: user.id });
      if (accessError) throw new Error("Could not check your access: " + accessError.message);
      if (!allowed) throw new Error("Niza Fuel is not switched on for your login. Ask a Super Admin to turn it on in your role.");

      if (action === "refresh" || action === "sync") {
        const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
        if (!(roles || []).some((r: { role: string }) => r.role === "super_admin")) {
          throw new Error("Only a Super Admin can refresh the price data");
        }
      }
    }

    if (action === "status") {
      const { data: sync } = await admin.from("fuel_price_sync").select("*").eq("id", 1).maybeSingle();
      return json({ success: true, sync, source_configured: isConfigured() });
    }

    if (action === "overview") {
      const cache = await prepareCache(admin);
      const fuelIn = String(body.fuel || "e10").toLowerCase();
      const { data: overview, error: overviewError } = await admin.rpc("fuel_market_overview", { p_fuel: fuelIn });
      if (overviewError) throw new Error("Could not build the overview: " + overviewError.message);
      const { data: sync } = await admin.from("fuel_price_sync").select("last_fetched_at, source_published_at, row_count").eq("id", 1).maybeSingle();
      return json({
        success: true,
        overview,
        cache: { last_fetched_at: sync?.last_fetched_at ?? null, source_published_at: sync?.source_published_at ?? null, stations_held: sync?.row_count ?? 0, stale: cache.stale, refreshing: cache.refreshing, warning: cache.warning },
      });
    }

    if (action === "sync") {
      const result = await syncIfDue(admin, body.force === true);
      const { data: sync } = await admin.from("fuel_price_sync").select("*").eq("id", 1).maybeSingle();
      return json({ success: true, result, sync });
    }

    if (action === "refresh") {
      const result = await refreshCache(admin);
      const { data: sync } = await admin.from("fuel_price_sync").select("*").eq("id", 1).maybeSingle();
      return json({ success: true, result, sync });
    }

    if (action !== "search") throw new Error("Unknown action");

    const cache = await prepareCache(admin);

    // Where to search from: latitude/longitude, or a postcode / city typed in `query`.
    let center: { lat: number; lng: number; label: string };
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (body.lat !== undefined && body.lng !== undefined && body.lat !== "" && body.lng !== "" &&
        Number.isFinite(lat) && Number.isFinite(lng)) {
      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) throw new Error("Latitude or longitude is out of range");
      center = { lat, lng, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
    } else {
      center = await geocode(admin, String(body.query ?? body.postcode ?? body.city ?? ""));
    }

    const radius = Math.min(Math.max(Number(body.radius_km) || 10, 0.5), 100);
    const limit = Math.min(Math.max(Math.floor(Number(body.limit) || 20), 1), 100);
    const fuelIn = String(body.fuel || "e10").toLowerCase();
    const fuel = ["e10", "e5", "b7"].includes(fuelIn) ? fuelIn : null;
    const sort = body.sort === "price" ? "price" : "distance";

    const { data, error } = await admin.rpc("nearby_fuel_stations", {
      p_lat: center.lat, p_lng: center.lng, p_radius_km: radius, p_fuel: fuel, p_limit: limit, p_sort: sort,
    });
    if (error) throw new Error("Search failed: " + error.message);

    const { data: sync } = await admin.from("fuel_price_sync").select("last_fetched_at, source_published_at, row_count").eq("id", 1).maybeSingle();

    // deno-lint-ignore no-explicit-any
    const stations = (data || []).map((s: any) => ({
      id: s.id,
      brand: s.brand,
      name: s.name,
      address: s.address,
      city: s.city,
      postcode: s.postcode,
      latitude: s.latitude,
      longitude: s.longitude,
      distance_km: Math.round(s.distance_km * 100) / 100,
      prices: {
        e10: s.e10 === null ? null : Number(s.e10),
        e5: s.e5 === null ? null : Number(s.e5),
        b7: s.b7 === null ? null : Number(s.b7),
      },
      price: fuel ? (s[fuel] === null ? null : Number(s[fuel])) : null,
      price_updated_at: s.source_updated_at,
    }));

    return json({
      success: true,
      center,
      radius_km: radius,
      fuel: fuel || "any",
      sort,
      count: stations.length,
      stations,
      cache: { last_fetched_at: sync?.last_fetched_at ?? null, source_published_at: sync?.source_published_at ?? null, stations_held: sync?.row_count ?? 0, stale: cache.stale, refreshing: cache.refreshing, warning: cache.warning },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "An error occurred";
    console.error("fuel-prices error:", message);
    // 200 so the app can show the message (invoke() hides the body of non-2xx replies).
    return json({ success: false, error: message });
  }
});
