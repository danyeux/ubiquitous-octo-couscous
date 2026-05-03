-- Allow anonymous users to view rewards tied to their anonymous cards
CREATE POLICY "Anonymous can view own rewards"
ON public.rewards FOR SELECT
USING (
  card_id IN (
    SELECT cc.id FROM public.customer_cards cc
    WHERE cc.device_id IS NOT NULL AND cc.is_anonymous = true
  )
);