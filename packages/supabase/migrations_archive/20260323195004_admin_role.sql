-- =============================================================================
-- 008: Admin Role + Business Registration
-- Adds role system, secure business registration, public visibility, admin RLS
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Add role column to profiles
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN role text NOT NULL DEFAULT 'user'
  CHECK (role IN ('user', 'business_owner', 'admin'));

-- ---------------------------------------------------------------------------
-- 2. is_admin() helper — used in RLS policies
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. register_business() — atomic business creation + role assignment
--    SECURITY DEFINER so it bypasses RLS for the role update
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_business(
  p_business_name text,
  p_slug          text,
  p_country       text DEFAULT 'CZ',
  p_currency      text DEFAULT 'CZK'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id    uuid;
  v_business_id uuid;
BEGIN
  v_user_id := (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Prevent double registration
  IF EXISTS (SELECT 1 FROM public.businesses WHERE owner_id = v_user_id) THEN
    RAISE EXCEPTION 'User already owns a business';
  END IF;

  -- Create business
  INSERT INTO public.businesses (owner_id, name, slug, country_code, currency_code)
  VALUES (v_user_id, p_business_name, p_slug, p_country, p_currency)
  RETURNING id INTO v_business_id;

  -- Promote user to business_owner
  UPDATE public.profiles SET role = 'business_owner' WHERE id = v_user_id;

  RETURN v_business_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Public business visibility (for mobile explore tab)
--    Uses SECURITY DEFINER helper to avoid RLS recursion with loyalty_programs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.business_has_active_program(p_business_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.loyalty_programs
    WHERE business_id = p_business_id AND is_active = true
  );
$$;

CREATE POLICY "Anyone can view businesses with active programs"
  ON public.businesses FOR SELECT
  USING (public.business_has_active_program(id));

-- ---------------------------------------------------------------------------
-- 5. Admin RLS bypass policies
-- ---------------------------------------------------------------------------

-- profiles
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- businesses
CREATE POLICY "Admins can view all businesses"
  ON public.businesses FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update all businesses"
  ON public.businesses FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete businesses"
  ON public.businesses FOR DELETE
  USING (public.is_admin());

-- loyalty_programs
CREATE POLICY "Admins can view all programs"
  ON public.loyalty_programs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update all programs"
  ON public.loyalty_programs FOR UPDATE
  USING (public.is_admin());

CREATE POLICY "Admins can delete programs"
  ON public.loyalty_programs FOR DELETE
  USING (public.is_admin());

-- customer_cards
CREATE POLICY "Admins can view all cards"
  ON public.customer_cards FOR SELECT
  USING (public.is_admin());

-- loyalty_events
CREATE POLICY "Admins can view all events"
  ON public.loyalty_events FOR SELECT
  USING (public.is_admin());

-- rewards
CREATE POLICY "Admins can view all rewards"
  ON public.rewards FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update all rewards"
  ON public.rewards FOR UPDATE
  USING (public.is_admin());
