import Link from 'next/link';
import { SurfaceBadge, SurfaceCard } from '@/components/server-ui';
import { CreditCard, Globe, QrCode, RadioButton } from '@phosphor-icons/react/dist/ssr';

const FEATURES = [
  {
    Icon: RadioButton,
    title: 'NFC Tap',
    description:
      'Customers tap their phone on your NFC tag. One tap, one stamp. No app download required.',
  },
  {
    Icon: QrCode,
    title: 'QR Codes',
    description:
      'Rotating QR codes with 30-second tokens. Secure, single-use, and compatible with any camera.',
  },
  {
    Icon: CreditCard,
    title: 'POS API',
    description:
      'Integrate stamps directly into your point-of-sale system for automatic collection on every purchase.',
  },
  {
    Icon: Globe,
    title: 'Web Widget',
    description:
      'Embed a loyalty widget on your website so customers can collect during online orders.',
  },
];

const TIERS = [
  {
    name: 'Free',
    price: '0',
    features: ['1 program', '1 collection method', '50 customers', 'Stamps only'],
    cta: 'Get Started',
    highlighted: false,
  },
  {
    name: 'Starter',
    price: '19',
    features: [
      '1 program',
      '2 collection methods',
      '500 customers',
      'Stamps + Points',
      '1k API calls/day',
    ],
    cta: 'Start Free Trial',
    highlighted: true,
  },
  {
    name: 'Pro',
    price: '49',
    features: ['5 programs', 'All methods', 'Unlimited customers', 'Webhooks', 'Unlimited API'],
    cta: 'Start Free Trial',
    highlighted: false,
  },
];

export default function LandingPage() {
  return (
    <div>
      <section className="px-6 py-20 text-center max-w-4xl mx-auto lg:py-32">
        <SurfaceBadge color="accent" className="mb-4">
          Now in Beta
        </SurfaceBadge>
        <h1 className="text-4xl font-bold tracking-tight mb-6 lg:text-6xl">
          Digital loyalty cards
          <br />
          <span className="text-accent">your customers actually use</span>
        </h1>
        <p className="text-lg text-muted max-w-2xl mx-auto mb-8">
          Replace paper stamp cards with NFC taps, QR scans, and POS integrations. Set up in
          minutes. Free to start.
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/register" className="button button--primary button--lg">
            Create Free Account
          </Link>
          <Link href="/login" className="button button--ghost button--lg">
            Sign In
          </Link>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 px-6 py-16 bg-surface">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-2">How it works</h2>
          <p className="text-muted text-center mb-12">Three steps to loyal customers</p>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              {
                step: '1',
                title: 'Create a program',
                desc: 'Set up your stamp card or points program in the dashboard. Choose collection methods.',
              },
              {
                step: '2',
                title: 'Customers collect',
                desc: 'Tap NFC, scan QR, or collect automatically via your POS. Works with or without an account.',
              },
              {
                step: '3',
                title: 'Reward loyalty',
                desc: 'Customers earn rewards when they hit your target. You see real-time stats in your dashboard.',
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-accent/10 text-accent font-bold text-xl flex items-center justify-center mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="product" className="scroll-mt-24 px-6 py-16 max-w-5xl mx-auto">
        <h2 className="text-2xl font-bold text-center mb-2">Every way to collect</h2>
        <p className="text-muted text-center mb-12">
          All methods feed the same system. Mix and match.
        </p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {FEATURES.map(({ Icon, title, description }) => (
            <SurfaceCard key={title}>
              <div className="p-5">
                <div className="flex gap-4 items-start">
                  <div className="w-11 h-11 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0">
                    <Icon size={22} weight="fill" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">{title}</h3>
                    <p className="text-sm text-muted">{description}</p>
                  </div>
                </div>
              </div>
            </SurfaceCard>
          ))}
        </div>
      </section>

      <section id="pricing" className="scroll-mt-24 px-6 py-16 bg-surface">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-center mb-2">Simple pricing</h2>
          <p className="text-muted text-center mb-12">Start free, upgrade when you grow</p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {TIERS.map((tier) => (
              <SurfaceCard
                key={tier.name}
                className={tier.highlighted ? 'border-2 border-accent shadow-lg' : ''}
              >
                <div className="p-6">
                  <h3 className="font-semibold text-lg">{tier.name}</h3>
                  <div className="mt-2 mb-4">
                    <span className="text-3xl font-bold">${tier.price}</span>
                    <span className="text-muted text-sm">/month</span>
                  </div>
                  <ul className="space-y-2 mb-6">
                    {tier.features.map((feature) => (
                      <li key={feature} className="text-sm text-muted flex items-center gap-2">
                        <span className="text-success" aria-hidden="true">
                          ✓
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/register"
                    className={`button ${tier.highlighted ? 'button--primary' : 'button--ghost'} w-full justify-center`}
                  >
                    {tier.cta}
                  </Link>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-20 text-center">
        <h2 className="text-2xl font-bold mb-4">Ready to boost customer loyalty?</h2>
        <p className="text-muted mb-8">Set up your first program in under 5 minutes.</p>
        <Link href="/register" className="button button--primary button--lg">
          Get Started Free
        </Link>
      </section>
    </div>
  );
}
