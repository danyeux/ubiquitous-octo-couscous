-- The pre-timezone 4-arg register_business survived 20260501163826_unified_onboarding,
-- which only dropped the 5-arg variant. Onboarding is now exclusively
-- complete_business_onboarding(); drop both signatures defensively.

DROP FUNCTION IF EXISTS public.register_business(text, text, text, text);
DROP FUNCTION IF EXISTS public.register_business(text, text, text, text, text);
