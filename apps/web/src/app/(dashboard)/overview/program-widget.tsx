'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Button,
  Label,
  Link,
  NumberField,
  ProgressCircle,
  Separator,
  Switch,
} from '@heroui/react';
import { HoverCard, ItemCard, ItemCardGroup, PressableFeedback, Widget } from '@heroui-pro/react';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';
import { CardPreview } from './program/card-preview';
import { modifiersFromProgram, type ModifiersState } from './program/modifiers-section';
import type { CardTheme } from '@bonuscard/shared';

type Program = {
  id: string;
  reward: string;
  stamp_target: number | null;
  is_active: boolean;
  modifiers: Record<string, unknown> | null;
  card_theme: CardTheme | null;
  program_type: string;
  collection_methods?: string[];
};

interface ProgramWidgetProps {
  program: Program | null;
}

type ModifierSettingsCard = 'streak' | 'lucky' | null;
type ModifierSaveTarget = 'firstVisit' | 'streak' | 'lucky' | 'stack' | null;

const MODIFIER_HOVER_CARD_CLASSNAME = 'w-[min(20rem,calc(100vw-2rem))]';
const MODIFIER_ITEM_CLASSNAME = 'relative cursor-pointer overflow-hidden';
const MODIFIER_HOVER_DELAY_MS = 150;

function ProgramLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium uppercase tracking-wide text-muted">{children}</p>;
}

function ProgramFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <ProgramLabel>{label}</ProgramLabel>
      <p className="text-sm text-foreground">{value}</p>
    </div>
  );
}

function clampInteger(value: number, min: number, max: number, fallback: number) {
  const next = Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(max, Math.max(min, next));
}

function persistOnFieldExit(e: React.FocusEvent<HTMLElement>, persist: () => void) {
  if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) {
    return;
  }

  persist();
}

function stopModifierActionPropagation(event: React.MouseEvent) {
  event.stopPropagation();
}

function SavingIndicator({ label, show }: { label: string; show: boolean }) {
  if (!show) return null;

  return (
    <ProgressCircle isIndeterminate aria-label={label} size="sm">
      <ProgressCircle.Track>
        <ProgressCircle.TrackCircle />
        <ProgressCircle.FillCircle />
      </ProgressCircle.Track>
    </ProgressCircle>
  );
}

function ModifierTitle({
  children,
  isSaving,
  label,
}: {
  children: React.ReactNode;
  isSaving: boolean;
  label: string;
}) {
  return (
    <ItemCard.Title className="flex items-center gap-2">
      {children}
      <SavingIndicator label={label} show={isSaving} />
    </ItemCard.Title>
  );
}

export function ProgramWidget({ program }: ProgramWidgetProps) {
  const { t } = useT('overview');
  const { t: tProgram } = useT('program');
  const [modifiers, setModifiers] = useState<ModifiersState>(() =>
    modifiersFromProgram(program?.modifiers),
  );
  const [confirmedModifiers, setConfirmedModifiers] = useState<ModifiersState>(() =>
    modifiersFromProgram(program?.modifiers),
  );
  const [isSavingModifiers, setIsSavingModifiers] = useState(false);
  const [savingModifier, setSavingModifier] = useState<ModifierSaveTarget>(null);
  const [modifierFeedback, setModifierFeedback] = useState('');
  const [openModifierSettings, setOpenModifierSettings] = useState<ModifierSettingsCard>(null);
  const modifierSettingsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredModifierSettings = useRef<Exclude<ModifierSettingsCard, null> | null>(null);

  function clearModifierSettingsTimer() {
    if (!modifierSettingsTimer.current) return;

    clearTimeout(modifierSettingsTimer.current);
    modifierSettingsTimer.current = null;
  }

  function openModifierSettingsAfterDelay(rule: Exclude<ModifierSettingsCard, null>) {
    if (isSavingModifiers) return;

    hoveredModifierSettings.current = rule;
    clearModifierSettingsTimer();
    modifierSettingsTimer.current = setTimeout(() => {
      if (openModifierSettings && openModifierSettings !== rule) {
        persistModifierDraftIfChanged(openModifierSettings);
      }

      setOpenModifierSettings(rule);
    }, MODIFIER_HOVER_DELAY_MS);
  }

  function keepModifierSettingsOpen(rule: Exclude<ModifierSettingsCard, null>) {
    hoveredModifierSettings.current = rule;
    clearModifierSettingsTimer();
  }

  function closeModifierSettingsAfterDelay(rule: Exclude<ModifierSettingsCard, null>) {
    if (hoveredModifierSettings.current === rule) {
      hoveredModifierSettings.current = null;
    }

    clearModifierSettingsTimer();
    modifierSettingsTimer.current = setTimeout(() => {
      if (hoveredModifierSettings.current === rule) return;

      persistModifierDraftIfChanged(rule);
      setOpenModifierSettings((current) => (current === rule ? null : current));
    }, MODIFIER_HOVER_DELAY_MS);
  }

  useEffect(() => {
    clearModifierSettingsTimer();

    const next = modifiersFromProgram(program?.modifiers);

    setModifiers(next);
    setConfirmedModifiers(next);
    setIsSavingModifiers(false);
    setSavingModifier(null);
    setModifierFeedback('');
    setOpenModifierSettings(null);

    return clearModifierSettingsTimer;
  }, [program?.id, program?.modifiers]);

  if (!program) {
    return (
      <Widget>
        <Widget.Header>
          <Widget.Title>{t('yourProgram')}</Widget.Title>
        </Widget.Header>
        <Widget.Content>
          <div className="flex min-h-full flex-1 items-end rounded-2xl border-2 border-dashed border-border bg-transparent p-6">
            <Link href="/dashboard/program" className="button button--primary button--sm">
              {t('createProgramAction')}
            </Link>
          </div>
        </Widget.Content>
      </Widget>
    );
  }

  const activeProgram = program;

  const collectionMethods = (program.collection_methods ?? []).map((method) =>
    method === 'nfc' ? tProgram('methodNfc') : method === 'qr' ? tProgram('methodQr') : method,
  );
  const enabledModifierCount = [
    modifiers.first_visit_double.enabled,
    modifiers.streak_bonus.enabled,
    modifiers.lucky_double.enabled,
  ].filter(Boolean).length;

  async function persistModifiers(next: ModifiersState, target: ModifierSaveTarget = null) {
    setSavingModifier(target);
    setIsSavingModifiers(true);
    setModifierFeedback('');

    const supabase = createClient();
    const { error } = await supabase
      .from('loyalty_programs')
      .update({ modifiers: next })
      .eq('id', activeProgram.id);

    setIsSavingModifiers(false);
    setSavingModifier(null);

    if (error) {
      setModifiers(confirmedModifiers);
      setModifierFeedback(t('modifierUpdateError'));
      return false;
    }

    setConfirmedModifiers(next);
    return true;
  }

  async function commitModifiers(next: ModifiersState, target: ModifierSaveTarget = null) {
    setModifiers(next);
    return persistModifiers(next, target);
  }

  function updateModifierDraft(next: ModifiersState) {
    setModifierFeedback('');
    setModifiers(next);
  }

  function persistModifierDraftIfChanged(target: ModifierSettingsCard = openModifierSettings) {
    if (isSavingModifiers || JSON.stringify(modifiers) === JSON.stringify(confirmedModifiers)) {
      return;
    }

    void persistModifiers(modifiers, target);
  }

  function handleModifierSettingsChange(rule: Exclude<ModifierSettingsCard, null>, isOpen: boolean) {
    if (isOpen) {
      clearModifierSettingsTimer();
      if (openModifierSettings && openModifierSettings !== rule) {
        persistModifierDraftIfChanged(openModifierSettings);
      }

      setOpenModifierSettings(rule);
      return;
    }

    if (hoveredModifierSettings.current === rule) {
      return;
    }

    persistModifierDraftIfChanged(rule);
    setOpenModifierSettings((current) => (current === rule ? null : current));
  }

  function commitFirstVisitEnabled(selected: boolean) {
    void commitModifiers(
      {
        ...modifiers,
        first_visit_double: { enabled: selected },
      },
      'firstVisit',
    );
  }

  async function commitStreakEnabled(selected: boolean) {
    const next = {
      ...modifiers,
      streak_bonus: { ...modifiers.streak_bonus, enabled: selected },
    };
    const saved = await commitModifiers(next, 'streak');

    if (!saved) return;
    setOpenModifierSettings(selected ? 'streak' : null);
  }

  async function commitLuckyEnabled(selected: boolean) {
    const next = {
      ...modifiers,
      lucky_double: { ...modifiers.lucky_double, enabled: selected },
    };
    const saved = await commitModifiers(next, 'lucky');

    if (!saved) return;
    setOpenModifierSettings(selected ? 'lucky' : null);
  }

  function commitStackEnabled(selected: boolean) {
    void commitModifiers(
      {
        ...modifiers,
        stack_bonuses: selected,
      },
      'stack',
    );
  }

  const goalValue =
    activeProgram.program_type === 'stamps'
      ? t('stampTarget', { count: String(activeProgram.stamp_target ?? 10) })
      : t('pointsProgram');
  const statusValue = activeProgram.is_active ? tProgram('active') : tProgram('inactive');

  return (
    <Widget>
      <Widget.Header>
        <Widget.Title>{t('yourProgram')}</Widget.Title>
        <Link href="/dashboard/program">
          {t('editProgram')}
        </Link>
      </Widget.Header>

      <Widget.Content className="space-y-6">
        <div className="flex justify-center">
          <CardPreview
            theme={(activeProgram.card_theme ?? {}) as CardTheme}
            reward={activeProgram.reward}
            stampTarget={activeProgram.stamp_target ?? 10}
          />
        </div>

        {activeProgram.program_type === 'stamps' ? (
          <div className="flex flex-col gap-3">
            <ItemCardGroup variant="transparent">
              <ItemCardGroup.Header>
                <ItemCardGroup.Title>{t('modifiersLabel')}</ItemCardGroup.Title>
              </ItemCardGroup.Header>

              <ItemCardGroup variant="secondary" className="overflow-hidden">
                <ItemCard
                aria-disabled={isSavingModifiers || undefined}
                className={MODIFIER_ITEM_CLASSNAME}
                onClick={() => {
                  if (isSavingModifiers) return;
                  commitFirstVisitEnabled(!modifiers.first_visit_double.enabled);
                }}
              >
                <PressableFeedback.Highlight />
                <ItemCard.Content>
                  <ModifierTitle
                    label={t('modifierUpdating')}
                    isSaving={savingModifier === 'firstVisit'}
                  >
                    {tProgram('firstVisitDouble')}
                  </ModifierTitle>
                </ItemCard.Content>
                <ItemCard.Action onClick={stopModifierActionPropagation}>
                  <Switch
                    aria-label={tProgram('firstVisitDouble')}
                    isDisabled={isSavingModifiers}
                    isSelected={modifiers.first_visit_double.enabled}
                    onChange={commitFirstVisitEnabled}
                  >
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch>
                </ItemCard.Action>
              </ItemCard>

              <Separator />

              <ItemCard
                aria-disabled={isSavingModifiers || undefined}
                className={MODIFIER_ITEM_CLASSNAME}
                onMouseEnter={
                  modifiers.streak_bonus.enabled
                    ? () => openModifierSettingsAfterDelay('streak')
                    : undefined
                }
                onMouseLeave={
                  modifiers.streak_bonus.enabled
                    ? () => closeModifierSettingsAfterDelay('streak')
                    : undefined
                }
                onClick={() => {
                  if (isSavingModifiers) return;
                  void commitStreakEnabled(!modifiers.streak_bonus.enabled);
                }}
              >
                <PressableFeedback.Highlight />
                <ItemCard.Content>
                  <ModifierTitle label={t('modifierUpdating')} isSaving={savingModifier === 'streak'}>
                    {tProgram('streakBonus')}
                  </ModifierTitle>
                </ItemCard.Content>
                <ItemCard.Action onClick={stopModifierActionPropagation}>
                  {modifiers.streak_bonus.enabled ? (
                      <HoverCard
                        closeDelay={MODIFIER_HOVER_DELAY_MS}
                        open={openModifierSettings === 'streak'}
                        openDelay={MODIFIER_HOVER_DELAY_MS}
                        onOpenChange={(isOpen) => handleModifierSettingsChange('streak', isOpen)}
                      >
                        <HoverCard.Trigger>
                          <Switch
                            aria-label={tProgram('streakBonus')}
                            isDisabled={isSavingModifiers}
                            isSelected={modifiers.streak_bonus.enabled}
                            onChange={(selected) => void commitStreakEnabled(selected)}
                          >
                            <Switch.Control>
                              <Switch.Thumb />
                            </Switch.Control>
                          </Switch>
                        </HoverCard.Trigger>
                        <HoverCard.Content
                          className={MODIFIER_HOVER_CARD_CLASSNAME}
                          offset={10}
                          placement="top"
                          onMouseEnter={() => keepModifierSettingsOpen('streak')}
                          onMouseLeave={() => closeModifierSettingsAfterDelay('streak')}
                        >
                            <HoverCard.Arrow />
                            <div
                              className="space-y-4"
                              onBlur={(event) =>
                                persistOnFieldExit(event, persistModifierDraftIfChanged)
                              }
                            >
                              <p className="text-sm font-semibold text-foreground">
                                {tProgram('streakBonus')}
                              </p>

                              <NumberField
                                fullWidth
                                isDisabled={isSavingModifiers}
                                maxValue={30}
                                minValue={2}
                                name="streak-required"
                                value={modifiers.streak_bonus.required_streak}
                                variant="secondary"
                                onChange={(value) => {
                                  updateModifierDraft({
                                    ...modifiers,
                                    streak_bonus: {
                                      ...modifiers.streak_bonus,
                                      required_streak: clampInteger(value, 2, 30, 2),
                                    },
                                  });
                                }}
                              >
                                <Label className="text-muted font-normal">
                                  {tProgram('streakRequired')}
                                </Label>
                                <NumberField.Group>
                                  <NumberField.DecrementButton />
                                  <NumberField.Input />
                                  <NumberField.IncrementButton />
                                </NumberField.Group>
                              </NumberField>

                              <NumberField
                                fullWidth
                                isDisabled={isSavingModifiers}
                                maxValue={5}
                                minValue={1}
                                name="streak-bonus-stamps"
                                value={modifiers.streak_bonus.bonus_stamps}
                                variant="secondary"
                                onChange={(value) => {
                                  updateModifierDraft({
                                    ...modifiers,
                                    streak_bonus: {
                                      ...modifiers.streak_bonus,
                                      bonus_stamps: clampInteger(value, 1, 5, 1),
                                    },
                                  });
                                }}
                              >
                                <Label className="text-muted font-normal">
                                  {tProgram('streakBonusStamps')}
                                </Label>
                                <NumberField.Group>
                                  <NumberField.DecrementButton />
                                  <NumberField.Input />
                                  <NumberField.IncrementButton />
                                </NumberField.Group>
                              </NumberField>

                              <div className="flex flex-col gap-2">
                                <Label className="text-muted font-normal">
                                  {tProgram('streakPeriod')}
                                </Label>
                                <div className="flex flex-wrap gap-2">
                                  {(['day', 'week', 'month'] as const).map((period) => (
                                    <Button
                                      key={period}
                                      size="sm"
                                      variant={
                                        modifiers.streak_bonus.period === period
                                          ? 'primary'
                                          : 'secondary'
                                      }
                                      isDisabled={isSavingModifiers}
                                      onPress={() => {
                                        if (modifiers.streak_bonus.period === period) return;
                                        void commitModifiers(
                                          {
                                            ...modifiers,
                                            streak_bonus: { ...modifiers.streak_bonus, period },
                                          },
                                          'streak',
                                        );
                                      }}
                                    >
                                      {tProgram(
                                        `streakPeriod${period.charAt(0).toUpperCase() + period.slice(1)}`,
                                      )}
                                    </Button>
                                  ))}
                                </div>
                              </div>
                            </div>
                        </HoverCard.Content>
                      </HoverCard>
                    ) : (
                      <Switch
                        aria-label={tProgram('streakBonus')}
                        isDisabled={isSavingModifiers}
                        isSelected={modifiers.streak_bonus.enabled}
                        onChange={(selected) => void commitStreakEnabled(selected)}
                      >
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch>
                  )}
                </ItemCard.Action>
              </ItemCard>

              <Separator />

              <ItemCard
                aria-disabled={isSavingModifiers || undefined}
                className={MODIFIER_ITEM_CLASSNAME}
                onMouseEnter={
                  modifiers.lucky_double.enabled
                    ? () => openModifierSettingsAfterDelay('lucky')
                    : undefined
                }
                onMouseLeave={
                  modifiers.lucky_double.enabled
                    ? () => closeModifierSettingsAfterDelay('lucky')
                    : undefined
                }
                onClick={() => {
                  if (isSavingModifiers) return;
                  void commitLuckyEnabled(!modifiers.lucky_double.enabled);
                }}
              >
                <PressableFeedback.Highlight />
                <ItemCard.Content>
                  <ModifierTitle label={t('modifierUpdating')} isSaving={savingModifier === 'lucky'}>
                    {tProgram('luckyDouble')}
                  </ModifierTitle>
                </ItemCard.Content>
                <ItemCard.Action onClick={stopModifierActionPropagation}>
                  {modifiers.lucky_double.enabled ? (
                      <HoverCard
                        closeDelay={MODIFIER_HOVER_DELAY_MS}
                        open={openModifierSettings === 'lucky'}
                        openDelay={MODIFIER_HOVER_DELAY_MS}
                        onOpenChange={(isOpen) => handleModifierSettingsChange('lucky', isOpen)}
                      >
                        <HoverCard.Trigger>
                          <Switch
                            aria-label={tProgram('luckyDouble')}
                            isDisabled={isSavingModifiers}
                            isSelected={modifiers.lucky_double.enabled}
                            onChange={(selected) => void commitLuckyEnabled(selected)}
                          >
                            <Switch.Control>
                              <Switch.Thumb />
                            </Switch.Control>
                          </Switch>
                        </HoverCard.Trigger>
                        <HoverCard.Content
                          className={MODIFIER_HOVER_CARD_CLASSNAME}
                          offset={10}
                          placement="top"
                          onMouseEnter={() => keepModifierSettingsOpen('lucky')}
                          onMouseLeave={() => closeModifierSettingsAfterDelay('lucky')}
                        >
                            <HoverCard.Arrow />
                            <div
                              className="space-y-4"
                              onBlur={(event) =>
                                persistOnFieldExit(event, persistModifierDraftIfChanged)
                              }
                            >
                              <p className="text-sm font-semibold text-foreground">
                                {tProgram('luckyDouble')}
                              </p>

                              <NumberField
                                fullWidth
                                isDisabled={isSavingModifiers}
                                maxValue={100}
                                minValue={1}
                                name="lucky-chance"
                                value={modifiers.lucky_double.chance_percent}
                                variant="secondary"
                                onChange={(value) => {
                                  updateModifierDraft({
                                    ...modifiers,
                                    lucky_double: {
                                      ...modifiers.lucky_double,
                                      chance_percent: clampInteger(value, 1, 100, 1),
                                    },
                                  });
                                }}
                              >
                                <Label className="text-muted font-normal">
                                  {tProgram('luckyChance')}
                                </Label>
                                <NumberField.Group>
                                  <NumberField.DecrementButton />
                                  <NumberField.Input />
                                  <NumberField.IncrementButton />
                                </NumberField.Group>
                              </NumberField>
                            </div>
                        </HoverCard.Content>
                      </HoverCard>
                    ) : (
                      <Switch
                        aria-label={tProgram('luckyDouble')}
                        isDisabled={isSavingModifiers}
                        isSelected={modifiers.lucky_double.enabled}
                        onChange={(selected) => void commitLuckyEnabled(selected)}
                      >
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch>
                  )}
                </ItemCard.Action>
              </ItemCard>

              {enabledModifierCount >= 2 ? (
                <>
                  <Separator />
                  <ItemCard
                    aria-disabled={isSavingModifiers || undefined}
                    className={MODIFIER_ITEM_CLASSNAME}
                    onClick={() => {
                      if (isSavingModifiers) return;
                      commitStackEnabled(!modifiers.stack_bonuses);
                    }}
                  >
                    <PressableFeedback.Highlight />
                    <ItemCard.Content>
                      <ModifierTitle
                        label={t('modifierUpdating')}
                        isSaving={savingModifier === 'stack'}
                      >
                        {tProgram('stackBonuses')}
                      </ModifierTitle>
                    </ItemCard.Content>
                    <ItemCard.Action onClick={stopModifierActionPropagation}>
                      <Switch
                        aria-label={tProgram('stackBonuses')}
                        isDisabled={isSavingModifiers}
                        isSelected={modifiers.stack_bonuses}
                        onChange={commitStackEnabled}
                      >
                        <Switch.Control>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch>
                    </ItemCard.Action>
                  </ItemCard>
                </>
              ) : null}
              </ItemCardGroup>
            </ItemCardGroup>

            {modifierFeedback ? <p className="text-xs text-danger">{modifierFeedback}</p> : null}
          </div>
        ) : null}
      </Widget.Content>
    </Widget>
  );
}
