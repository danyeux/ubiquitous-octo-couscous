import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { getBusinessInitials, getContrastColor } from '@bonuscard/shared';

/**
 * Mobile business identity image. Mirrors the web `<BusinessAvatar>` contract:
 * renders `logo_url` when present, falls back to a deterministic initials chip
 * tinted from the resolved theme primary when null OR when the image fails
 * to load.
 *
 * Used by the Explore list, shop detail header, and any other mobile surface
 * that shows business identity outside the BonusCard itself.
 */
export function BusinessAvatar({
  business,
  size = 48,
  /** Background color of the initials fallback chip; pass the resolved theme
   * primary so the placeholder feels on-brand. Falls back to a neutral. */
  tintColor,
  borderRadius,
}: {
  business: { name: string; logo_url: string | null };
  size?: number;
  tintColor?: string;
  borderRadius?: number;
}) {
  const [errored, setErrored] = useState(false);

  // Reset the error flag whenever the URL changes — otherwise replacing a
  // previously-broken logo with a working one would keep the fallback.
  useEffect(() => {
    setErrored(false);
  }, [business.logo_url]);

  const radius = borderRadius ?? Math.round(size * 0.25);

  if (!business.logo_url || errored) {
    const bg = tintColor ?? '#E5E7EB';
    const fg = tintColor ? getContrastColor(tintColor) : '#374151';
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{
            color: fg,
            fontWeight: '700',
            fontSize: Math.round(size * 0.4),
          }}
        >
          {getBusinessInitials(business.name)}
        </Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri: business.logo_url }}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: tintColor ?? '#E5E7EB',
      }}
      onError={() => setErrored(true)}
      accessibilityIgnoresInvertColors
    />
  );
}
