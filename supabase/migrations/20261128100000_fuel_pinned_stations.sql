-- Niza Fuel: stations a person highlights ("pins") inside one of their saved locations.
-- Pinned stations are shown in a different colour at the top of that location's list.
-- Station ids come from the price data and stay the same when new prices arrive.
-- Each person only ever touches their own saved locations (existing row rules), so pins are private too.
ALTER TABLE public.fuel_saved_searches
  ADD COLUMN IF NOT EXISTS pinned_station_ids text[] NOT NULL DEFAULT '{}';
