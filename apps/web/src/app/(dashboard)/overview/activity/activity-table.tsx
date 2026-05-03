'use client';

import Link from 'next/link';
import type { ComponentType } from 'react';
import { ContactlessPayment, Gift, QrCode, Stamp } from '@phosphor-icons/react';
import { Chip, Spinner, Table } from '@heroui/react';
import { useT } from '@/lib/i18n';
import type { ActivityEvent } from './activity-types';

const TYPE_ICONS = {
  collection: Stamp,
  redeem: Gift,
} as const;

const SOURCE_ICONS = {
  nfc: ContactlessPayment,
  qr: QrCode,
} as const;

const VISIT_CHIP_CLASSES = {
  first_visit: 'chip--feature-soft',
  return_visit: 'chip--feature-soft',
} as const;

const TYPE_CHIP_CLASS = 'chip--highlight-soft';
const METHOD_CHIP_CLASS = 'chip--info-soft';

function ActivityChipContent({
  icon: Icon,
  label,
}: {
  icon: ComponentType<{ className?: string; size?: number; weight?: 'bold' | 'regular' | 'fill' | 'duotone' | 'light' | 'thin' }>;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon size={14} weight="bold" className="shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function TypeChip({ type, label }: { type: ActivityEvent['type']; label: string }) {
  const Icon = TYPE_ICONS[type];

  return (
    <Chip size="sm" variant="soft" className={TYPE_CHIP_CLASS}>
      <ActivityChipContent icon={Icon} label={label} />
    </Chip>
  );
}

export function MethodChip({ source, label }: { source: 'qr' | 'nfc'; label: string }) {
  return (
    <Chip size="sm" variant="soft" className={METHOD_CHIP_CLASS}>
      <ActivityChipContent icon={SOURCE_ICONS[source]} label={label} />
    </Chip>
  );
}

export function VisitChip({
  visit,
  label,
}: {
  visit: 'first_visit' | 'return_visit';
  label: string;
}) {
  return (
    <Chip size="sm" variant="soft" className={VISIT_CHIP_CLASSES[visit]}>
      {label}
    </Chip>
  );
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function NonApplicableCell() {
  return <span className="text-muted">-</span>;
}

function CollectionCell({
  event,
  stampValueLabel,
  visitLabels,
}: {
  event: ActivityEvent;
  stampValueLabel: (count: number) => string;
  visitLabels: Record<'first_visit' | 'return_visit', string>;
}) {
  if (event.type !== 'collection') {
    return <NonApplicableCell />;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-medium text-foreground">{stampValueLabel(event.value)}</span>
      {event.visitType ? (
        <VisitChip visit={event.visitType} label={visitLabels[event.visitType]} />
      ) : null}
    </div>
  );
}

export function ActivityTable({
  events,
  emptyMessage,
  footerHref,
  footerLabel,
  ariaLabel,
  containedScroll = false,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
}: {
  events: ActivityEvent[];
  emptyMessage: string;
  footerHref?: string;
  footerLabel?: string;
  ariaLabel: string;
  containedScroll?: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
}) {
  const { t } = useT('activity');

  const typeLabels: Record<ActivityEvent['type'], string> = {
    collection: t('typeCollection'),
    redeem: t('typeRedeem'),
  };

  const visitLabels: Record<'first_visit' | 'return_visit', string> = {
    first_visit: t('visitFirst'),
    return_visit: t('visitReturn'),
  };

  const sourceLabels: Record<'qr' | 'nfc', string> = {
    nfc: t('sourceNfc'),
    qr: t('sourceQr'),
  };

  const stampValueLabel = (count: number) => t('stampValue', { count });

  return (
    <>
      <div className="space-y-3 md:hidden">
        {events.length === 0 ? (
          <div className="rounded-xl border border-separator px-4 py-8 text-center text-sm text-muted">
            {emptyMessage}
          </div>
        ) : (
          events.map((event) => {
            const customerName =
              event.card?.customer?.full_name ?? event.card?.customer?.email ?? t('anonymous');
            const isAnon = event.card?.is_anonymous ?? !event.card?.customer;
            return (
              <div key={event.id} className="rounded-xl border border-separator p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={`font-medium ${isAnon ? 'text-muted' : 'text-foreground'}`}>
                      {customerName}
                    </p>
                    <p className="text-xs text-muted">{formatDate(event.created_at)}</p>
                  </div>
                  <TypeChip type={event.type} label={typeLabels[event.type]} />
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-muted">{t('collectionColumn')}</dt>
                    <dd className="mt-1">
                      <CollectionCell
                        event={event}
                        stampValueLabel={stampValueLabel}
                        visitLabels={visitLabels}
                      />
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">{t('methodFilter')}</dt>
                    <dd className="mt-1">
                      {event.type === 'collection' && event.source ? (
                        <MethodChip
                          source={event.source}
                          label={sourceLabels[event.source as keyof typeof sourceLabels]}
                        />
                      ) : (
                        <NonApplicableCell />
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })
        )}
      </div>

      <div className={containedScroll ? 'hidden h-full min-h-0 md:block' : 'hidden md:block'}>
        <Table className={containedScroll ? 'h-full' : undefined}>
          <Table.ScrollContainer className={containedScroll ? 'h-full overflow-y-auto' : undefined}>
            <Table.Content
              aria-label={ariaLabel}
              className="min-w-[860px]"
            >
              <Table.Header className={containedScroll ? 'sticky top-0 z-10' : undefined}>
                <Table.Column isRowHeader className="min-w-60">{t('customer')}</Table.Column>
                <Table.Column className="min-w-32">{t('typeColumn')}</Table.Column>
                <Table.Column className="min-w-52">{t('collectionColumn')}</Table.Column>
                <Table.Column className="min-w-28">{t('methodFilter')}</Table.Column>
                <Table.Column className="min-w-36 text-end">{t('time')}</Table.Column>
              </Table.Header>
              <Table.Body
                renderEmptyState={() => (
                  <div
                    className={
                      containedScroll
                        ? 'flex h-full min-h-full items-center justify-center px-6 text-sm text-muted'
                        : 'flex min-h-48 items-center justify-center px-6 text-sm text-muted'
                    }
                  >
                    {emptyMessage}
                  </div>
                )}
              >
                {events.map((event) => {
                  const customerName =
                    event.card?.customer?.full_name ?? event.card?.customer?.email ?? t('anonymous');
                  const customerEmail = event.card?.customer?.email;
                  const isAnon = event.card?.is_anonymous ?? !event.card?.customer;
                  return (
                    <Table.Row key={event.id} id={event.id}>
                      <Table.Cell>
                        <div className="flex flex-col gap-1">
                          <span className={isAnon ? 'text-muted' : 'font-medium text-foreground'}>
                            {customerName}
                          </span>
                          {customerEmail && !isAnon ? (
                            <span className="text-xs text-muted">{customerEmail}</span>
                          ) : (
                            <span className="text-xs text-muted">{t('anonymous')}</span>
                          )}
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-start">
                          <TypeChip type={event.type} label={typeLabels[event.type]} />
                        </div>
                      </Table.Cell>
                      <Table.Cell>
                        <CollectionCell
                          event={event}
                          stampValueLabel={stampValueLabel}
                          visitLabels={visitLabels}
                        />
                      </Table.Cell>
                      <Table.Cell>
                        {event.type === 'collection' && event.source ? (
                          <div className="flex items-center justify-start">
                            <MethodChip
                              source={event.source}
                              label={sourceLabels[event.source as keyof typeof sourceLabels]}
                            />
                          </div>
                        ) : (
                          <NonApplicableCell />
                        )}
                      </Table.Cell>
                      <Table.Cell className="text-end whitespace-nowrap text-muted">
                        {formatDate(event.created_at)}
                      </Table.Cell>
                    </Table.Row>
                  );
                })}
                {containedScroll && hasMore && onLoadMore ? (
                  <Table.LoadMore isLoading={isLoadingMore} scrollOffset={0} onLoadMore={onLoadMore}>
                    <Table.LoadMoreContent>
                      <Spinner size="md" />
                    </Table.LoadMoreContent>
                  </Table.LoadMore>
                ) : null}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
          {footerHref && footerLabel ? (
            <Table.Footer>
              <div className="flex justify-end px-1">
                <Link href={footerHref} className="link text-sm">
                  {footerLabel}
                </Link>
              </div>
            </Table.Footer>
          ) : null}
        </Table>
      </div>
    </>
  );
}
