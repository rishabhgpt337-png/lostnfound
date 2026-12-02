-- Campus Lost & Found — User login & upload activity views for Supabase
-- Run this in the Supabase SQL Editor to inspect who logged in (name, email)
-- and what they uploaded or found directly in Supabase Table Editor / SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Active & recent login sessions with user name and email
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.login_sessions_view
WITH (security_invoker = true) AS
SELECT
  s.id AS session_id,
  u.id AS user_id,
  u.name,
  u.email,
  u.role,
  u.department,
  u.status AS account_status,
  s.created_at AS logged_in_at,
  s.expires_at,
  (s.expires_at > NOW() AND u.status = 'active') AS is_active,
  s.user_agent
FROM public.sessions s
JOIN public.users u ON u.id = s.user_id
ORDER BY s.created_at DESC;

-- ---------------------------------------------------------------------------
-- 2. Chronological login / registration / logout history with name and email
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.login_history_view
WITH (security_invoker = true) AS
SELECT
  a.id AS log_id,
  a.created_at AS logged_at,
  a.action,
  a.actor_id AS user_id,
  u.name AS user_name,
  COALESCE(u.email, NULLIF(a.meta, '')) AS user_email,
  u.role,
  a.meta AS detail
FROM public.audit_log a
LEFT JOIN public.users u ON u.id = a.actor_id
WHERE a.action IN ('auth.login', 'auth.login_failed', 'auth.logout', 'account.created')
ORDER BY a.id DESC;

-- ---------------------------------------------------------------------------
-- 3. Every uploaded / reported Lost or Found item with uploader name and email
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.user_uploads_view
WITH (security_invoker = true) AS
SELECT
  i.id AS item_id,
  i.type,
  i.title,
  i.category,
  i.status,
  i.location,
  i.occurred_on,
  i.image_path,
  (i.image_path <> '') AS has_photo,
  u.id AS uploader_id,
  u.name AS uploader_name,
  u.email AS uploader_email,
  u.department AS uploader_department,
  c_user.name AS claimed_by_name,
  c_user.email AS claimed_by_email,
  i.created_at AS uploaded_at
FROM public.items i
JOIN public.users u ON u.id = i.reporter_id
LEFT JOIN public.users c_user ON c_user.id = i.claimed_by
ORDER BY i.created_at DESC;

-- ---------------------------------------------------------------------------
-- 4. Per-user summary: login status + uploaded/found items
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.user_activity_summary
WITH (security_invoker = true) AS
SELECT
  u.id AS user_id,
  u.name,
  u.email,
  u.role,
  u.status,
  u.department,
  u.last_login_at,
  (
    SELECT COUNT(*)::INT
    FROM public.sessions s
    WHERE s.user_id = u.id AND s.expires_at > NOW()
  ) AS active_sessions,
  (
    SELECT COUNT(*)::INT
    FROM public.items i
    WHERE i.reporter_id = u.id
  ) AS total_uploads,
  (
    SELECT COUNT(*)::INT
    FROM public.items i
    WHERE i.reporter_id = u.id AND i.type = 'Lost'
  ) AS lost_reported,
  (
    SELECT COUNT(*)::INT
    FROM public.items i
    WHERE i.reporter_id = u.id AND i.type = 'Found'
  ) AS found_reported,
  (
    SELECT COUNT(*)::INT
    FROM public.items i
    WHERE i.reporter_id = u.id AND i.image_path <> ''
  ) AS photos_uploaded,
  (
    SELECT COALESCE(
      STRING_AGG(
        i.type || ': ' || i.title || ' [' || i.status || ']',
        ' | ' ORDER BY i.created_at DESC
      ),
      ''
    )
    FROM public.items i
    WHERE i.reporter_id = u.id
  ) AS uploaded_items,
  (
    SELECT COUNT(*)::INT
    FROM public.claims c
    WHERE c.claimant_id = u.id
  ) AS claims_made
FROM public.users u
ORDER BY u.last_login_at DESC NULLS LAST, u.created_at DESC;

-- ---------------------------------------------------------------------------
-- 5. Restrict direct anon/authenticated PostgREST access
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE
  public.login_sessions_view,
  public.login_history_view,
  public.user_uploads_view,
  public.user_activity_summary
FROM anon, authenticated;

GRANT SELECT ON TABLE
  public.login_sessions_view,
  public.login_history_view,
  public.user_uploads_view,
  public.user_activity_summary
TO service_role;
