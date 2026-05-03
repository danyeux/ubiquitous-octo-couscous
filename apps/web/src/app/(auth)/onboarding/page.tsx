import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import { OnboardingForm } from './onboarding-form';

export default async function OnboardingPage() {
  const user = await requireAuth();

  // Already fully onboarded — go to the dashboard. The proxy handles this for
  // most navigations; this guard catches direct hits to /onboarding.
  if (user.business?.onboarded_at && user.business.has_published_location) {
    redirect('/dashboard');
  }

  return <OnboardingForm userEmail={user.email} />;
}
