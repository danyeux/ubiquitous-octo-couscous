-- Tighten the business / customer user boundary.
--
-- 1. UNIQUE on businesses.owner_id closes the TOCTOU race in register_business
--    (the IF EXISTS check was advisory only).
-- 2. Drop redundant idx_businesses_owner_id (the UNIQUE constraint creates its
--    own index; idx_businesses_owner_covering with INCLUDE (id) stays for
--    queries that need the covering optimization).
-- 3. Recreate register_business without the profiles.role flip — business-owner
--    status is now derived from `EXISTS (SELECT 1 FROM businesses WHERE owner_id = uid)`
--    rather than stored in profiles.role.
-- 4. Backfill profiles.role from 'business_owner' to 'user'. The role column is
--    now scoped to 'user' | 'admin' only.

ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_owner_id_unique UNIQUE (owner_id);

DROP INDEX IF EXISTS public.idx_businesses_owner_id;

CREATE OR REPLACE FUNCTION public.register_business(
  p_business_name text,
  p_slug text,
  p_country text DEFAULT 'CZ'::text,
  p_currency text DEFAULT 'CZK'::text,
  p_timezone text DEFAULT 'UTC'::text
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_business_id uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM public.businesses WHERE owner_id = v_user_id) THEN
    RAISE EXCEPTION 'User already owns a business';
  END IF;

  BEGIN
    PERFORM timezone(p_timezone, now());
  EXCEPTION
    WHEN OTHERS THEN
      RAISE EXCEPTION 'Unsupported timezone';
  END;

  INSERT INTO public.businesses (owner_id, name, slug, country_code, currency_code, timezone)
  VALUES (v_user_id, p_business_name, p_slug, p_country, p_currency, p_timezone)
  RETURNING id INTO v_business_id;

  PERFORM public.generate_business_aes_key(v_business_id);

  RETURN v_business_id;
END;
$function$;

UPDATE public.profiles
SET role = 'user'
WHERE role = 'business_owner';

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role = ANY (ARRAY['user'::text, 'admin'::text]));
