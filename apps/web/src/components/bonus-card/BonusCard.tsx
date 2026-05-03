'use client';

import { memo, useMemo } from 'react';
import { Button } from '@heroui/react';
import { ArrowRight } from '@phosphor-icons/react';
import {
  CARD_ELEVATION,
  computeStampLayout,
  getBusinessInitials,
  getContrastColor,
  resolveBonusCardState,
  resolveCardTheme,
  type BonusCardProps,
} from '@bonuscard/shared';
import { useT } from '@/lib/i18n';
import { getStampIcon } from './stamp-icon-map';

const DEFAULT_LOGO_CHIP_SIZE = 32;

function pluralKey(remaining: number): string {
  if (remaining === 1) return 'stamps_remaining_one';
  if (remaining >= 2 && remaining <= 4) return 'stamps_remaining_few';
  return 'stamps_remaining_other';
}

function BonusCardImpl({
  businessName,
  businessLogo,
  currentStamps,
  targetStamps,
  rewardName,
  cardTheme,
  state = 'auto',
  mode = 'real',
  onClaim,
}: BonusCardProps) {
  const { t } = useT('card');
  const resolved = useMemo(() => resolveCardTheme(cardTheme), [cardTheme]);
  const layout = useMemo(
    () => computeStampLayout(targetStamps, resolved.stamp_shape),
    [targetStamps, resolved.stamp_shape],
  );

  const Icon = getStampIcon(resolved.stamp_icon);
  const concreteState = resolveBonusCardState(state, currentStamps, targetStamps);
  const filledCount =
    concreteState === 'complete'
      ? targetStamps
      : concreteState === 'empty'
        ? 0
        : Math.min(currentStamps, targetStamps);
  const remaining = Math.max(0, targetStamps - filledCount);
  const showConnectingLine = filledCount > 0;

  // Header colors: use the filled stamp background as the themed surface so
  // basic and advanced modes share one resolved primary.
  const headerBg = resolved.filled_stamp_bg;
  const headerText = getContrastColor(headerBg);
  // ~20% alpha tint of the contrast color for the logo chip background.
  // SYNC WITH: apps/mobile/components/bonus-card/BonusCard.tsx
  const logoChipBg = `${headerText}33`;
  const borderColor =
    concreteState === 'complete' && resolved.complete_border_color
      ? resolved.complete_border_color
      : 'var(--separator, rgb(229 229 229))';
  const showInitials = !businessLogo;
  const initials = useMemo(() => getBusinessInitials(businessName), [businessName]);

  // Connecting-line geometry — must match the mobile renderer so visuals
  // align across platforms at the same target/shape.
  const totalRowWidth =
    layout.stampWidth * targetStamps + layout.gap * Math.max(0, targetStamps - 1);
  const connectingLineWidth = Math.max(0, totalRowWidth - layout.stampWidth);

  return (
    <div
      role={mode === 'demo' ? 'figure' : undefined}
      aria-label={mode === 'demo' ? `${businessName} — preview` : undefined}
      className={`flex flex-col overflow-hidden border ${CARD_ELEVATION.webClass}`}
      style={{
        aspectRatio: '1.588 / 1',
        minWidth: 280,
        maxWidth: 480,
        width: '100%',
        backgroundColor: 'var(--surface, #ffffff)',
        borderColor,
        borderRadius: 'var(--radius-lg, 12px)',
      }}
    >
      {/* Header */}
      <header
        className="flex items-center gap-3 px-4 py-3"
        style={{
          backgroundColor: headerBg,
          color: headerText,
          flex: '0 0 auto',
        }}
      >
        {showInitials ? (
          <div
            className="flex items-center justify-center rounded-md font-semibold"
            style={{
              width: DEFAULT_LOGO_CHIP_SIZE,
              height: DEFAULT_LOGO_CHIP_SIZE,
              backgroundColor: logoChipBg,
              fontSize: 13,
              flex: '0 0 auto',
            }}
            aria-hidden
          >
            {initials}
          </div>
        ) : (
          // Plain <img>; Next/Image wants a remote-pattern config we don't want
          // to fight here, and the logo size is fixed.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={businessLogo!}
            alt=""
            width={DEFAULT_LOGO_CHIP_SIZE}
            height={DEFAULT_LOGO_CHIP_SIZE}
            className="rounded-md object-cover"
            style={{
              flex: '0 0 auto',
              backgroundColor: logoChipBg,
            }}
          />
        )}
        <h3
          className="truncate text-base font-semibold"
          style={{ color: headerText, lineHeight: 1.2 }}
        >
          {businessName}
        </h3>
      </header>

      {/* Body — stamps row */}
      <div
        className="relative flex flex-1 items-center justify-center px-4"
        style={{ backgroundColor: '#ffffff' }}
      >
        {/* Connecting line — centered behind the stamp row, spanning from the
            center of the first stamp to the center of the last. */}
        {showConnectingLine && (
          <span
            aria-hidden
            className="pointer-events-none absolute"
            style={{
              top: '50%',
              left: '50%',
              width: connectingLineWidth,
              height: 2,
              transform: 'translate(-50%, -50%)',
              backgroundColor: resolved.empty_stamp_bg,
              zIndex: 0,
            }}
          />
        )}
        <ol
          className="relative flex items-center"
          style={{ gap: layout.gap, zIndex: 1 }}
          aria-label={t('aria_stamp_progress', { current: filledCount, target: targetStamps })}
        >
          {Array.from({ length: targetStamps }, (_, i) => {
            const isFilled = i < filledCount;
            return (
              <li
                key={i}
                className="flex items-center justify-center"
                style={{
                  width: layout.stampWidth,
                  height: layout.stampHeight,
                  // 9999px makes both circle and pill render as a stadium —
                  // the shape comes from the width/height ratio, not the radius.
                  borderRadius: 9999,
                  backgroundColor: isFilled ? resolved.filled_stamp_bg : '#ffffff',
                  border: isFilled ? 'none' : `1.5px solid ${resolved.empty_stamp_bg}`,
                  flex: '0 0 auto',
                }}
              >
                {isFilled && (
                  <Icon
                    size={layout.iconSize}
                    color={resolved.filled_stamp_color}
                    weight="bold"
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Footer */}
      <footer
        className="flex items-center justify-between gap-2 border-t px-4 py-3"
        style={{
          backgroundColor: '#ffffff',
          borderTopColor: 'rgb(229 229 229 / 0.6)',
          flex: '0 0 auto',
        }}
      >
        <span className="truncate text-sm font-semibold" style={{ color: '#111827' }}>
          {rewardName}
        </span>
        {concreteState === 'complete' && onClaim ? (
          <Button
            size="sm"
            onPress={onClaim}
            className="font-semibold"
            style={{
              backgroundColor: resolved.filled_stamp_bg,
              color: resolved.filled_stamp_color,
            }}
          >
            <span className="flex items-center gap-1">
              {t('claim')}
              <ArrowRight size={14} weight="bold" />
            </span>
          </Button>
        ) : concreteState === 'complete' ? (
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: resolved.filled_stamp_bg,
              color: resolved.filled_stamp_color,
            }}
          >
            {t('complete')}
          </span>
        ) : (
          <span
            className="rounded-full px-3 py-1 text-xs font-medium"
            style={{
              backgroundColor: 'rgb(243 244 246)',
              color: 'rgb(75 85 99)',
            }}
          >
            {remaining > 0 ? t(pluralKey(remaining), { count: remaining }) : ''}
          </span>
        )}
      </footer>
    </div>
  );
}

export const BonusCard = memo(BonusCardImpl);
