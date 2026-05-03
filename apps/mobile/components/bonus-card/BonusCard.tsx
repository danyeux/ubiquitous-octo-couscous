import { memo, useMemo } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { ArrowRight } from 'phosphor-react-native';
import { useTranslation } from 'react-i18next';
import {
  CARD_ELEVATION,
  computeStampLayout,
  getBusinessInitials,
  getContrastColor,
  resolveBonusCardState,
  resolveCardTheme,
  type BonusCardProps,
} from '@bonuscard/shared';
import { getStampIcon } from './stamp-icon-map';

const LOGO_CHIP_SIZE = 32;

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
  onPress,
}: BonusCardProps) {
  const { t } = useTranslation();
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

  const headerBg = resolved.filled_stamp_bg;
  const headerText = getContrastColor(headerBg);
  // ~20% alpha tint of the contrast color for the logo chip background.
  // SYNC WITH: apps/web/src/components/bonus-card/BonusCard.tsx
  const logoChipBg = `${headerText}33`;
  const initials = useMemo(() => getBusinessInitials(businessName), [businessName]);
  const showInitials = !businessLogo;

  const borderColor =
    concreteState === 'complete' && resolved.complete_border_color
      ? resolved.complete_border_color
      : '#E5E7EB';

  const totalRowWidth = layout.stampWidth * targetStamps + layout.gap * Math.max(0, targetStamps - 1);

  const elevationStyle =
    Platform.OS === 'ios'
      ? CARD_ELEVATION.ios
      : Platform.OS === 'android'
        ? CARD_ELEVATION.android
        : {};

  const isPressable = Boolean(onPress) && mode !== 'demo';
  const accessibilityLabel = `${businessName}. ${t('card.aria_stamp_progress', {
    current: filledCount,
    target: targetStamps,
  })}.${concreteState === 'complete' ? ` ${t('card.complete')}.` : ''}`;

  const cardBody = (
    // When `isPressable`, the outer Pressable owns the accessibility role and
    // label — the inner View must opt out so iOS does not double-announce.
    <View
      accessible={!isPressable}
      accessibilityLabel={isPressable ? undefined : accessibilityLabel}
      style={[
        {
          aspectRatio: 1.588,
          minWidth: 280,
          maxWidth: 480,
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderColor,
          borderWidth: 1,
          borderRadius: 14,
          overflow: 'hidden',
        },
        elevationStyle,
      ]}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          paddingVertical: 12,
          backgroundColor: headerBg,
          gap: 10,
        }}
      >
        {showInitials ? (
          <View
            style={{
              width: LOGO_CHIP_SIZE,
              height: LOGO_CHIP_SIZE,
              borderRadius: 8,
              backgroundColor: logoChipBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: headerText, fontWeight: '700', fontSize: 13 }}>{initials}</Text>
          </View>
        ) : (
          <Image
            source={{ uri: businessLogo }}
            style={{
              width: LOGO_CHIP_SIZE,
              height: LOGO_CHIP_SIZE,
              borderRadius: 8,
              backgroundColor: logoChipBg,
            }}
            accessibilityIgnoresInvertColors
          />
        )}
        <Text
          numberOfLines={1}
          style={{
            color: headerText,
            fontWeight: '600',
            fontSize: 16,
            flex: 1,
          }}
        >
          {businessName}
        </Text>
      </View>

      {/* Stamp row */}
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 14,
          backgroundColor: '#FFFFFF',
        }}
      >
        {/* Connecting line behind stamps */}
        {showConnectingLine && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: '50%',
              height: 2,
              width: totalRowWidth - layout.stampWidth,
              backgroundColor: resolved.empty_stamp_bg,
              marginTop: -1,
              zIndex: 0,
            }}
          />
        )}
        <View style={{ flexDirection: 'row', gap: layout.gap, zIndex: 1 }}>
          {Array.from({ length: targetStamps }, (_, i) => {
            const isFilled = i < filledCount;
            return (
              <View
                key={i}
                style={{
                  width: layout.stampWidth,
                  height: layout.stampHeight,
                  borderRadius: layout.stampHeight / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isFilled ? resolved.filled_stamp_bg : '#FFFFFF',
                  borderWidth: isFilled ? 0 : 1.5,
                  borderColor: isFilled ? 'transparent' : resolved.empty_stamp_bg,
                }}
              >
                {isFilled && (
                  <Icon
                    size={layout.iconSize}
                    color={resolved.filled_stamp_color}
                    weight="bold"
                  />
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* Footer */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
          paddingVertical: 12,
          borderTopWidth: 1,
          borderTopColor: 'rgba(229,229,229,0.6)',
          backgroundColor: '#FFFFFF',
          gap: 8,
        }}
      >
        <Text
          numberOfLines={1}
          style={{ flex: 1, fontWeight: '600', fontSize: 14, color: '#111827' }}
        >
          {rewardName}
        </Text>
        {concreteState === 'complete' && onClaim ? (
          <Pressable
            onPress={onClaim}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 14,
              paddingVertical: 6,
              borderRadius: 16,
              backgroundColor: resolved.filled_stamp_bg,
            }}
            accessibilityRole="button"
            accessibilityLabel={t('card.claim')}
          >
            <Text style={{ color: resolved.filled_stamp_color, fontWeight: '600', fontSize: 13 }}>
              {t('card.claim')}
            </Text>
            <ArrowRight size={14} color={resolved.filled_stamp_color} weight="bold" />
          </Pressable>
        ) : concreteState === 'complete' ? (
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 4,
              borderRadius: 12,
              backgroundColor: resolved.filled_stamp_bg,
            }}
          >
            <Text style={{ color: resolved.filled_stamp_color, fontSize: 12, fontWeight: '600' }}>
              {t('card.complete')}
            </Text>
          </View>
        ) : (
          <View
            style={{
              paddingHorizontal: 12,
              paddingVertical: 4,
              borderRadius: 12,
              backgroundColor: '#F3F4F6',
            }}
          >
            <Text style={{ color: '#4B5563', fontSize: 12, fontWeight: '500' }}>
              {remaining > 0 ? t('card.stamps_remaining', { count: remaining }) : ''}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  if (isPressable) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
        {cardBody}
      </Pressable>
    );
  }

  return cardBody;
}

export const BonusCard = memo(BonusCardImpl);
