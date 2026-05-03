-- =============================================================================
-- 004: Row-Level Security Policies
-- =============================================================================

-- ---------------------------------------------------------------------------
-- profiles: users can read/update their own profile
-- ---------------------------------------------------------------------------
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- businesses: owners can CRUD their own businesses
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can view own businesses"
  ON public.businesses FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "Business owners can insert businesses"
  ON public.businesses FOR INSERT
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Business owners can update own businesses"
  ON public.businesses FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Business owners can delete own businesses"
  ON public.businesses FOR DELETE
  USING (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- loyalty_programs: business owners manage; anyone can read active programs
-- ---------------------------------------------------------------------------
CREATE POLICY "Anyone can view active programs"
  ON public.loyalty_programs FOR SELECT
  USING (
    is_active = true
    OR business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY "Business owners can insert programs"
  ON public.loyalty_programs FOR INSERT
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

CREATE POLICY "Business owners can update programs"
  ON public.loyalty_programs FOR UPDATE
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

CREATE POLICY "Business owners can delete programs"
  ON public.loyalty_programs FOR DELETE
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- customer_cards: customers see their own; business owners see their program cards
-- ---------------------------------------------------------------------------
CREATE POLICY "Customers can view own cards"
  ON public.customer_cards FOR SELECT
  USING (customer_id = auth.uid());

CREATE POLICY "Business owners can view program cards"
  ON public.customer_cards FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert cards"
  ON public.customer_cards FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update cards"
  ON public.customer_cards FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- loyalty_events: customers see own events; business owners see program events
-- ---------------------------------------------------------------------------
CREATE POLICY "Customers can view own events"
  ON public.loyalty_events FOR SELECT
  USING (
    card_id IN (SELECT id FROM public.customer_cards WHERE customer_id = auth.uid())
  );

CREATE POLICY "Business owners can view program events"
  ON public.loyalty_events FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert events"
  ON public.loyalty_events FOR INSERT
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- rewards: customers see own; business owners see program rewards
-- ---------------------------------------------------------------------------
CREATE POLICY "Customers can view own rewards"
  ON public.rewards FOR SELECT
  USING (
    card_id IN (SELECT id FROM public.customer_cards WHERE customer_id = auth.uid())
  );

CREATE POLICY "Business owners can view program rewards"
  ON public.rewards FOR SELECT
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage rewards"
  ON public.rewards FOR ALL
  USING (true)
  WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- nfc_tags: business owners only
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can manage NFC tags"
  ON public.nfc_tags FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- qr_configs: business owners via program ownership
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can manage QR configs"
  ON public.qr_configs FOR ALL
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- widget_configs: business owners via program ownership
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can manage widget configs"
  ON public.widget_configs FOR ALL
  USING (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    program_id IN (
      SELECT lp.id FROM public.loyalty_programs lp
      JOIN public.businesses b ON b.id = lp.business_id
      WHERE b.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- business_api_keys: business owners only (key_hash never exposed to client)
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can manage API keys"
  ON public.business_api_keys FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- business_webhooks: business owners only
-- ---------------------------------------------------------------------------
CREATE POLICY "Business owners can manage webhooks"
  ON public.business_webhooks FOR ALL
  USING (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid()));
