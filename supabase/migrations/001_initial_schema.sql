-- Campus Lost & Found — Supabase PostgreSQL schema, views, RPCs, RLS, and Storage
-- Run this migration in the Supabase SQL Editor or via `supabase db push`.

-- ---------------------------------------------------------------------------
-- 0. Safely preserve any legacy prototype `items` table before creating new schema
-- ---------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'items' AND column_name = 'contact_name'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'items' AND column_name = 'reporter_id'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'items_legacy'
    ) THEN
      DROP POLICY IF EXISTS "Allow public read access on items" ON public.items;
      DROP POLICY IF EXISTS "Allow public insert on items" ON public.items;
      DROP POLICY IF EXISTS "Allow public update on items" ON public.items;
      ALTER TABLE public.items RENAME TO items_legacy;
    END IF;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'items_legacy'
  ) THEN
    ALTER TABLE public.items_legacy ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "deny_direct_items_legacy" ON public.items_legacy;
    CREATE POLICY "deny_direct_items_legacy" ON public.items_legacy
      FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
    REVOKE ALL ON TABLE public.items_legacy FROM anon, authenticated;
    GRANT ALL ON TABLE public.items_legacy TO service_role;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  department      TEXT NOT NULL DEFAULT '',
  phone           TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at   TIMESTAMPTZ,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower
  ON public.users (LOWER(email));

CREATE TABLE IF NOT EXISTS public.sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  user_agent TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON public.sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON public.sessions (expires_at);

CREATE TABLE IF NOT EXISTS public.items (
  id              TEXT PRIMARY KEY,
  type            TEXT NOT NULL CHECK (type IN ('Lost', 'Found')),
  title           TEXT NOT NULL,
  category        TEXT NOT NULL,
  description     TEXT NOT NULL,
  secret_detail   TEXT NOT NULL DEFAULT '',
  location        TEXT NOT NULL,
  occurred_on     DATE NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'active', 'rejected', 'claimed', 'recovered', 'archived')),
  reporter_id     TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  image_path      TEXT NOT NULL DEFAULT '',
  moderation_note TEXT NOT NULL DEFAULT '',
  reviewed_by     TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at     TIMESTAMPTZ,
  claimed_by      TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recovered_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_items_status_created ON public.items (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_items_type ON public.items (type);
CREATE INDEX IF NOT EXISTS idx_items_reporter ON public.items (reporter_id);

CREATE TABLE IF NOT EXISTS public.claims (
  id          TEXT PRIMARY KEY,
  item_id     TEXT NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  claimant_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  proof       TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_claims_item ON public.claims (item_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON public.claims (claimant_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_claims_one_pending
  ON public.claims (item_id, claimant_id) WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS public.flags (
  id          TEXT PRIMARY KEY,
  item_id     TEXT NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_flags_status ON public.flags (status);

CREATE TABLE IF NOT EXISTS public.audit_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id    TEXT REFERENCES public.users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id   TEXT NOT NULL DEFAULT '',
  meta        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON public.audit_log (created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Read views (security_invoker = true respects caller RLS)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.items_with_reporter
WITH (security_invoker = true) AS
SELECT
  i.id,
  i.type,
  i.title,
  i.category,
  i.description,
  i.secret_detail,
  i.location,
  i.occurred_on::TEXT AS occurred_on,
  i.status,
  i.reporter_id,
  i.image_path,
  i.moderation_note,
  i.reviewed_by,
  i.reviewed_at,
  i.claimed_by,
  i.created_at,
  i.updated_at,
  i.recovered_at,
  u.name AS reporter_name,
  u.department AS reporter_department,
  (SELECT COUNT(*)::INT FROM public.claims c WHERE c.item_id = i.id AND c.status = 'pending') AS claim_count,
  (SELECT COUNT(*)::INT FROM public.flags f WHERE f.item_id = i.id AND f.status = 'open') AS flag_count,
  (SELECT c.id FROM public.claims c WHERE c.item_id = i.id AND c.status = 'approved' LIMIT 1) AS approved_claim_id
FROM public.items i
JOIN public.users u ON u.id = i.reporter_id;

CREATE OR REPLACE VIEW public.claims_with_people
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.item_id,
  c.claimant_id,
  c.message,
  c.proof,
  c.status,
  c.review_note,
  c.reviewed_by,
  c.reviewed_at,
  c.created_at,
  u.name AS claimant_name,
  u.email AS claimant_email,
  u.phone AS claimant_phone,
  i.title AS item_title,
  i.type AS item_type,
  i.status AS item_status
FROM public.claims c
JOIN public.users u ON u.id = c.claimant_id
JOIN public.items i ON i.id = c.item_id;

CREATE OR REPLACE VIEW public.flags_with_people
WITH (security_invoker = true) AS
SELECT
  f.id,
  f.item_id,
  f.reporter_id,
  f.reason,
  f.note,
  f.status,
  f.created_at,
  f.resolved_by,
  f.resolved_at,
  u.name AS reporter_name,
  i.title AS item_title
FROM public.flags f
JOIN public.users u ON u.id = f.reporter_id
JOIN public.items i ON i.id = f.item_id;

CREATE OR REPLACE VIEW public.audit_log_with_actor
WITH (security_invoker = true) AS
SELECT
  a.id,
  a.actor_id,
  u.name AS actor_name,
  a.action,
  a.target_type,
  a.target_id,
  a.meta,
  a.created_at
FROM public.audit_log a
LEFT JOIN public.users u ON u.id = a.actor_id;

-- ---------------------------------------------------------------------------
-- 3. Transactional & aggregate RPC functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.approve_claim_tx(
  p_claim_id TEXT,
  p_item_id TEXT,
  p_claimant_id TEXT,
  p_reviewer_id TEXT,
  p_note TEXT DEFAULT ''
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_item_status TEXT;
  v_claim_status TEXT;
BEGIN
  SELECT status INTO v_item_status
  FROM public.items
  WHERE id = p_item_id
  FOR UPDATE;

  IF v_item_status IS DISTINCT FROM 'active' THEN
    RETURN FALSE;
  END IF;

  SELECT status INTO v_claim_status
  FROM public.claims
  WHERE id = p_claim_id AND item_id = p_item_id
  FOR UPDATE;

  IF v_claim_status IS DISTINCT FROM 'pending' THEN
    RETURN FALSE;
  END IF;

  UPDATE public.claims
  SET status = 'approved',
      review_note = COALESCE(p_note, ''),
      reviewed_by = p_reviewer_id,
      reviewed_at = v_now
  WHERE id = p_claim_id;

  UPDATE public.claims
  SET status = 'rejected',
      review_note = 'Another student''s claim was approved for this item.',
      reviewed_by = p_reviewer_id,
      reviewed_at = v_now
  WHERE item_id = p_item_id
    AND id <> p_claim_id
    AND status = 'pending';

  UPDATE public.items
  SET status = 'claimed',
      claimed_by = p_claimant_id,
      updated_at = v_now
  WHERE id = p_item_id;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_platform_stats()
RETURNS TABLE (
  live_lost BIGINT,
  live_found BIGINT,
  recovered BIGINT,
  pending BIGINT,
  open_claims BIGINT,
  open_flags BIGINT,
  students BIGINT,
  total_reports BIGINT,
  returned_this_month BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.items WHERE type = 'Lost' AND status IN ('active', 'claimed')) AS live_lost,
    (SELECT COUNT(*) FROM public.items WHERE type = 'Found' AND status IN ('active', 'claimed')) AS live_found,
    (SELECT COUNT(*) FROM public.items WHERE status = 'recovered') AS recovered,
    (SELECT COUNT(*) FROM public.items WHERE status = 'pending') AS pending,
    (SELECT COUNT(*) FROM public.claims WHERE status = 'pending') AS open_claims,
    (SELECT COUNT(*) FROM public.flags WHERE status = 'open') AS open_flags,
    (SELECT COUNT(*) FROM public.users WHERE role = 'student' AND status = 'active') AS students,
    (SELECT COUNT(*) FROM public.items) AS total_reports,
    (
      SELECT COUNT(*)
      FROM public.items
      WHERE status = 'recovered'
        AND recovered_at >= DATE_TRUNC('month', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
    ) AS returned_this_month;
$$;

CREATE OR REPLACE FUNCTION public.get_tab_counts(
  p_q TEXT DEFAULT NULL,
  p_category TEXT DEFAULT NULL,
  p_from DATE DEFAULT NULL,
  p_to DATE DEFAULT NULL
)
RETURNS TABLE (
  all_count BIGINT,
  lost_count BIGINT,
  found_count BIGINT,
  recovered_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH filtered AS (
    SELECT i.type, i.status
    FROM public.items i
    WHERE (
      p_q IS NULL OR BTRIM(p_q) = '' OR
      i.title ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\' OR
      i.description ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\' OR
      i.location ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\' OR
      i.category ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\'
    )
    AND (p_category IS NULL OR p_category = '' OR p_category = 'All' OR i.category = p_category)
    AND (p_from IS NULL OR i.occurred_on >= p_from)
    AND (p_to IS NULL OR i.occurred_on <= p_to)
  )
  SELECT
    COUNT(*) FILTER (WHERE status IN ('active', 'claimed', 'recovered')) AS all_count,
    COUNT(*) FILTER (WHERE type = 'Lost' AND status IN ('active', 'claimed')) AS lost_count,
    COUNT(*) FILTER (WHERE type = 'Found' AND status IN ('active', 'claimed')) AS found_count,
    COUNT(*) FILTER (WHERE status = 'recovered') AS recovered_count
  FROM filtered;
$$;

CREATE OR REPLACE FUNCTION public.get_admin_users(p_q TEXT DEFAULT NULL)
RETURNS TABLE (
  id TEXT,
  name TEXT,
  email TEXT,
  role TEXT,
  status TEXT,
  department TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  report_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    u.id,
    u.name,
    u.email,
    u.role,
    u.status,
    u.department,
    u.phone,
    u.created_at,
    u.last_login_at,
    (SELECT COUNT(*) FROM public.items i WHERE i.reporter_id = u.id) AS report_count
  FROM public.users u
  WHERE (
    p_q IS NULL OR BTRIM(p_q) = '' OR
    u.name ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\' OR
    u.email ILIKE '%' || REPLACE(REPLACE(REPLACE(BTRIM(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%' ESCAPE '\'
  )
  ORDER BY CASE u.role WHEN 'admin' THEN 0 ELSE 1 END, u.created_at DESC
  LIMIT 200;
$$;

-- ---------------------------------------------------------------------------
-- 4. Row Level Security (RLS) policies
-- All reads/writes are authenticated and authorized on the Next.js server via
-- httpOnly session cookies and executed with the server-only service_role key.
-- Direct anon/authenticated PostgREST access is explicitly denied so sensitive
-- fields (password hashes, session tokens, secret details, claim proofs, PII)
-- can never be queried directly from the browser.
-- ---------------------------------------------------------------------------

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "deny_direct_users" ON public.users;
CREATE POLICY "deny_direct_users" ON public.users
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "deny_direct_sessions" ON public.sessions;
CREATE POLICY "deny_direct_sessions" ON public.sessions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "deny_direct_items" ON public.items;
CREATE POLICY "deny_direct_items" ON public.items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "deny_direct_claims" ON public.claims;
CREATE POLICY "deny_direct_claims" ON public.claims
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "deny_direct_flags" ON public.flags;
CREATE POLICY "deny_direct_flags" ON public.flags
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "deny_direct_audit_log" ON public.audit_log;
CREATE POLICY "deny_direct_audit_log" ON public.audit_log
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE
  public.users,
  public.sessions,
  public.items,
  public.claims,
  public.flags,
  public.audit_log,
  public.items_with_reporter,
  public.claims_with_people,
  public.flags_with_people,
  public.audit_log_with_actor
FROM anon, authenticated;

REVOKE ALL ON FUNCTION
  public.approve_claim_tx(TEXT, TEXT, TEXT, TEXT, TEXT),
  public.get_platform_stats(),
  public.get_tab_counts(TEXT, TEXT, DATE, DATE),
  public.get_admin_users(TEXT)
FROM PUBLIC, anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION
  public.approve_claim_tx(TEXT, TEXT, TEXT, TEXT, TEXT),
  public.get_platform_stats(),
  public.get_tab_counts(TEXT, TEXT, DATE, DATE),
  public.get_admin_users(TEXT)
TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Supabase Storage bucket & restrictive policies
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'item-photos',
  'item-photos',
  false,
  4194304,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  DROP POLICY IF EXISTS "deny_direct_item_photos_select" ON storage.objects;
  DROP POLICY IF EXISTS "deny_direct_item_photos_insert" ON storage.objects;
  DROP POLICY IF EXISTS "deny_direct_item_photos_update" ON storage.objects;
  DROP POLICY IF EXISTS "deny_direct_item_photos_delete" ON storage.objects;
  DROP POLICY IF EXISTS "restrict_direct_item_photos" ON storage.objects;
  CREATE POLICY "restrict_direct_item_photos" ON storage.objects
    AS RESTRICTIVE
    FOR ALL TO anon, authenticated
    USING (bucket_id <> 'item-photos')
    WITH CHECK (bucket_id <> 'item-photos');
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Skipped storage.objects policy (bucket item-photos is already private with RLS denying anon/authenticated by default).';
END $$;
