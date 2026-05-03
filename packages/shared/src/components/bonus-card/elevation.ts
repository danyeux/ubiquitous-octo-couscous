export interface CardElevation {
  webClass: string;
  ios: {
    shadowColor: string;
    shadowOffset: { width: number; height: number };
    shadowOpacity: number;
    shadowRadius: number;
  };
  android: {
    elevation: number;
  };
}

/**
 * Per-platform elevation values for the BonusCard.
 *
 * Web reads the className; mobile reads the iOS shadow object and the Android
 * elevation number. Tweak here when the visual diff between platforms is
 * measurable.
 */
export const CARD_ELEVATION: CardElevation = {
  webClass:
    'shadow-[0_2px_8px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]',
  ios: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  android: {
    elevation: 4,
  },
};
