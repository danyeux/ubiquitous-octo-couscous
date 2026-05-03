'use client';

import { Switch, Separator, Button, Label } from '@heroui/react';
import { useT } from '@/lib/i18n';

export type ModifiersState = {
  stack_bonuses: boolean;
  first_visit_double: { enabled: boolean };
  streak_bonus: {
    enabled: boolean;
    required_streak: number;
    period: 'day' | 'week' | 'month';
    bonus_stamps: number;
  };
  lucky_double: {
    enabled: boolean;
    chance_percent: number;
  };
};

export const DEFAULT_MODIFIERS: ModifiersState = {
  stack_bonuses: false,
  first_visit_double: { enabled: false },
  streak_bonus: {
    enabled: false,
    required_streak: 3,
    period: 'day',
    bonus_stamps: 1,
  },
  lucky_double: {
    enabled: false,
    chance_percent: 10,
  },
};

export function modifiersFromProgram(modifiers: Record<string, unknown> | null | undefined): ModifiersState {
  if (!modifiers || typeof modifiers !== 'object') return DEFAULT_MODIFIERS;
  const m = modifiers as Record<string, any>;
  return {
    stack_bonuses: m.stack_bonuses ?? false,
    first_visit_double: {
      enabled: m.first_visit_double?.enabled ?? false,
    },
    streak_bonus: {
      enabled: m.streak_bonus?.enabled ?? false,
      required_streak: m.streak_bonus?.required_streak ?? 3,
      period: m.streak_bonus?.period ?? 'day',
      bonus_stamps: m.streak_bonus?.bonus_stamps ?? 1,
    },
    lucky_double: {
      enabled: m.lucky_double?.enabled ?? false,
      chance_percent: m.lucky_double?.chance_percent ?? 10,
    },
  };
}

export function ModifiersSection({
  state,
  onChange,
}: {
  state: ModifiersState;
  onChange: (next: ModifiersState) => void;
}) {
  const { t } = useT('program');

  const enabledCount = [
    state.first_visit_double.enabled,
    state.streak_bonus.enabled,
    state.lucky_double.enabled,
  ].filter(Boolean).length;

  return (
    <div className="flex flex-col gap-4">
      {/* First Visit Double */}
      <div className="flex flex-row-reverse justify-between w-full items-center">
        <Switch
          isSelected={state.first_visit_double.enabled}
          onChange={(selected: boolean) =>
            onChange({
              ...state,
              first_visit_double: { enabled: selected },
            })
          }
        >
          <Switch.Control><Switch.Thumb /></Switch.Control>
        </Switch>
        <div>
          <p className="text-sm font-medium">{t('firstVisitDouble')}</p>
          <p className="text-xs text-muted">{t('firstVisitDoubleDesc')}</p>
        </div>
      </div>

      <Separator />

      {/* Streak Bonus */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-row-reverse justify-between w-full items-center">
          <Switch
            isSelected={state.streak_bonus.enabled}
            onChange={(selected: boolean) =>
              onChange({
                ...state,
                streak_bonus: { ...state.streak_bonus, enabled: selected },
              })
            }
          >
            <Switch.Control><Switch.Thumb /></Switch.Control>
          </Switch>
          <div>
            <p className="text-sm font-medium">{t('streakBonus')}</p>
            <p className="text-xs text-muted">{t('streakBonusDesc')}</p>
          </div>
        </div>
        {state.streak_bonus.enabled && (
          <div className="ml-1 pl-3 border-l-2 border-default flex flex-col gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">{t('streakRequired')}</label>
              <input
                type="number"
                value={state.streak_bonus.required_streak}
                onChange={(e) => {
                  const n = parseInt(e.target.value) || 2;
                  onChange({
                    ...state,
                    streak_bonus: {
                      ...state.streak_bonus,
                      required_streak: Math.min(30, Math.max(2, n)),
                    },
                  });
                }}
                className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
              />
            </div>
            <div>
              <p className="text-xs font-medium mb-1">{t('streakPeriod')}</p>
              <div className="flex gap-2">
                {(['day', 'week', 'month'] as const).map((p) => (
                  <Button
                    key={p}
                    variant={state.streak_bonus.period === p ? 'primary' : 'ghost'}
                    size="sm"
                    onPress={() =>
                      onChange({
                        ...state,
                        streak_bonus: { ...state.streak_bonus, period: p },
                      })
                    }
                  >
                    {t(`streakPeriod${p.charAt(0).toUpperCase() + p.slice(1)}` as any)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">{t('streakBonusStamps')}</label>
              <input
                type="number"
                value={state.streak_bonus.bonus_stamps}
                onChange={(e) => {
                  const n = parseInt(e.target.value) || 1;
                  onChange({
                    ...state,
                    streak_bonus: {
                      ...state.streak_bonus,
                      bonus_stamps: Math.min(5, Math.max(1, n)),
                    },
                  });
                }}
                className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      <Separator />

      {/* Lucky Double */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-row-reverse justify-between w-full items-center">
          <Switch
            isSelected={state.lucky_double.enabled}
            onChange={(selected: boolean) =>
              onChange({
                ...state,
                lucky_double: { ...state.lucky_double, enabled: selected },
              })
            }
          >
            <Switch.Control><Switch.Thumb /></Switch.Control>
          </Switch>
          <div>
            <p className="text-sm font-medium">{t('luckyDouble')}</p>
            <p className="text-xs text-muted">{t('luckyDoubleDesc')}</p>
          </div>
        </div>
        {state.lucky_double.enabled && (
          <div className="ml-1 pl-3 border-l-2 border-default">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium">{t('luckyChance')}</label>
              <input
                type="number"
                value={state.lucky_double.chance_percent}
                onChange={(e) => {
                  const n = parseInt(e.target.value) || 1;
                  onChange({
                    ...state,
                    lucky_double: {
                      ...state.lucky_double,
                      chance_percent: Math.min(100, Math.max(1, n)),
                    },
                  });
                }}
                className="h-10 rounded-md border border-border bg-transparent px-3 text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Stack Bonuses — only when 2+ modifiers enabled */}
      {enabledCount >= 2 && (
        <>
          <Separator />
          <div className="flex flex-row-reverse justify-between w-full items-center">
            <Switch
              isSelected={state.stack_bonuses}
              onChange={(selected: boolean) =>
                onChange({ ...state, stack_bonuses: selected })
              }
            >
              <Switch.Control><Switch.Thumb /></Switch.Control>
            </Switch>
            <div>
              <p className="text-sm font-medium">{t('stackBonuses')}</p>
              <p className="text-xs text-muted">
                {state.stack_bonuses ? t('stackOn') : t('stackOff')}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
