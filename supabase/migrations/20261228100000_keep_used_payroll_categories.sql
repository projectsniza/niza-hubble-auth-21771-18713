-- Deleting a payroll category used to delete its amounts from every past month as well.
-- The database now refuses to delete a category that is in use. No data is changed.
DO $$
DECLARE _name text;
BEGIN
  SELECT c.conname INTO _name
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
   WHERE c.conrelid = 'public.payroll_items'::regclass AND c.contype = 'f' AND a.attname = 'category_id'
   LIMIT 1;
  IF _name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.payroll_items DROP CONSTRAINT %I', _name);
  END IF;
  ALTER TABLE public.payroll_items
    ADD CONSTRAINT payroll_items_category_id_fkey
    FOREIGN KEY (category_id) REFERENCES public.payroll_categories(id) ON DELETE RESTRICT;
END $$;
