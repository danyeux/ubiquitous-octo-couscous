'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Label,
  Switch,
  TextField,
} from '@heroui/react';
import { Check } from '@phosphor-icons/react';
import { createClient } from '@/lib/supabase/client';
import { useT } from '@/lib/i18n';
import { ModifiersSection, modifiersFromProgram, type ModifiersState } from './modifiers-section';
import { CardThemeSection } from './card-theme-section';
import { DEFAULT_CARD_THEME, type CardTheme } from '@bonuscard/shared';

type Program = {
  id: string;
  reward: string;
  program_type: string;
  stamp_target: number | null;
  collection_methods: string[];
  is_active: boolean;
  modifiers: Record<string, unknown> | null;
  card_theme: CardTheme | null;
};

export function EditProgramForm({
  program,
  businessName,
  businessLogo,
}: {
  program: Program;
  businessName: string;
  businessLogo: string | null;
}) {
  const router = useRouter();
  const { t } = useT('program');
  const [error, setError] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [reward, setReward] = useState(program.reward);
  const [stampTarget, setStampTarget] = useState(program.stamp_target ?? 10);
  const [methods, setMethods] = useState<string[]>(program.collection_methods);
  const [isActive, setIsActive] = useState(program.is_active);
  const [modifiers, setModifiers] = useState<ModifiersState>(
    modifiersFromProgram(program.modifiers),
  );
  const [cardTheme, setCardTheme] = useState<CardTheme>(
    () => program.card_theme ?? { ...DEFAULT_CARD_THEME },
  );

  const legacyMethods = useMemo(
    () => program.collection_methods.filter((method) => method !== 'nfc' && method !== 'qr'),
    [program.collection_methods],
  );
  const initialModifiers = useMemo(
    () => modifiersFromProgram(program.modifiers),
    [program.modifiers],
  );
  const initialCardTheme = useMemo(
    () => JSON.stringify(program.card_theme ?? { ...DEFAULT_CARD_THEME }),
    [program.card_theme],
  );

  const isDirty = useMemo(() => {
    if (reward !== program.reward) return true;
    if (stampTarget !== (program.stamp_target ?? 10)) return true;
    if (isActive !== program.is_active) return true;
    if (
      JSON.stringify(methods.slice().sort()) !==
      JSON.stringify(program.collection_methods.slice().sort())
    ) {
      return true;
    }
    if (JSON.stringify(modifiers) !== JSON.stringify(initialModifiers)) return true;
    if (JSON.stringify(cardTheme) !== initialCardTheme) return true;
    return false;
  }, [
    reward,
    stampTarget,
    isActive,
    methods,
    modifiers,
    cardTheme,
    program,
    initialModifiers,
    initialCardTheme,
  ]);

  function toggleMethod(method: string) {
    setMethods((prev) =>
      prev.includes(method) ? prev.filter((item) => item !== method) : [...prev, method],
    );
  }

  async function handleSubmit(e?: React.FormEvent<HTMLFormElement>) {
    if (e) e.preventDefault();
    setError('');

    if (reward.length < 2 || reward.length > 100) {
      setError('Reward must be between 2 and 100 characters');
      return;
    }
    if (methods.length === 0) {
      setError('At least one collection method is required');
      return;
    }

    setSaveState('loading');

    const payload: Record<string, unknown> = {
      reward,
      collection_methods: [...legacyMethods, ...methods],
      is_active: isActive,
    };

    if (program.program_type === 'stamps') {
      payload.stamp_target = stampTarget;
      payload.modifiers = modifiers;
    }

    payload.card_theme = cardTheme;

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from('loyalty_programs')
      .update(payload)
      .eq('id', program.id);

    if (updateError) {
      setError(updateError.message);
      setSaveState('idle');
      return;
    }

    setSaveState('success');
    router.refresh();
    setTimeout(() => setSaveState('idle'), 2000);
  }

  const detailsCard = (
    <Card>
      <Card.Header>
        <Card.Title>{t('details')}</Card.Title>
        <Card.Description>{t('rewardRules')}</Card.Description>
      </Card.Header>
      <Card.Content>
        <form id="edit-program-form" onSubmit={handleSubmit} className="space-y-5">
          {error ? <Alert status="danger">{error}</Alert> : null}

          <div className="flex flex-wrap items-center gap-2">
            <Badge color="default" variant="soft">
              {program.program_type}
            </Badge>
            <Badge color={isActive ? 'success' : 'default'} variant="soft">
              {isActive ? t('active') : t('inactive')}
            </Badge>
          </div>

          <TextField name="reward" type="text">
            <Label>{t('reward')}</Label>
            <Input
              value={reward}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReward(e.target.value)}
              variant="secondary"
            />
          </TextField>

          {program.program_type === 'stamps' ? (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_140px]">
              <div className="space-y-3">
                <p className="text-sm font-medium text-foreground">{t('collectionMethods')}</p>
                {legacyMethods.length > 0 ? (
                  <p className="text-xs text-warning">
                    This program uses collection methods that are no longer available in the UI.
                    Saving will keep them unchanged.
                  </p>
                ) : null}
                <div className="space-y-3 rounded-2xl bg-background-secondary p-4">
                  <Checkbox
                    isSelected={methods.includes('nfc')}
                    onChange={() => toggleMethod('nfc')}
                  >
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <Checkbox.Content>
                      <Label>{t('methodNfc')}</Label>
                    </Checkbox.Content>
                  </Checkbox>
                  <Checkbox isSelected={methods.includes('qr')} onChange={() => toggleMethod('qr')}>
                    <Checkbox.Control>
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <Checkbox.Content>
                      <Label>{t('methodQr')}</Label>
                    </Checkbox.Content>
                  </Checkbox>
                </div>
                {methods.length === 0 ? (
                  <p className="text-xs text-danger">{t('methodRequired')}</p>
                ) : null}
              </div>

              <div>
                <TextField name="stampTarget" type="number">
                  <Label>{t('stampGoal')}</Label>
                  <Input
                    value={String(stampTarget)}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                      const next = Number.parseInt(e.target.value, 10) || 10;
                      setStampTarget(Math.min(12, Math.max(5, next)));
                    }}
                    variant="secondary"
                  />
                </TextField>
                {stampTarget !== program.stamp_target ? (
                  <p className="mt-2 text-xs text-warning">{t('stampTargetWarning')}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between rounded-2xl bg-background-secondary p-4">
            <div>
              <p className="text-sm font-medium text-foreground">
                {isActive ? t('active') : t('inactive')}
              </p>
              <p className="text-xs text-muted">
                {isActive ? 'Customers can collect stamps' : 'Stamp collection is paused'}
              </p>
            </div>
            <Switch isSelected={isActive} onChange={(selected: boolean) => setIsActive(selected)}>
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch>
          </div>
        </form>
      </Card.Content>
    </Card>
  );

  const modifiersCard =
    program.program_type === 'stamps' ? (
      <Card>
        <Card.Header>
          <Card.Title>{t('modifiers')}</Card.Title>
          <Card.Description>{t('modifiersDesc')}</Card.Description>
        </Card.Header>
        <Card.Content>
          <ModifiersSection state={modifiers} onChange={setModifiers} />
        </Card.Content>
      </Card>
    ) : null;

  const themeCard = (
    <Card>
      <Card.Header>
        <Card.Title>{t('cardAppearance')}</Card.Title>
        <Card.Description>{t('cardAppearanceDesc')}</Card.Description>
      </Card.Header>
      <Card.Content>
        <CardThemeSection
          theme={cardTheme}
          onChange={setCardTheme}
          reward={reward}
          stampTarget={program.program_type === 'stamps' ? stampTarget : undefined}
          businessName={businessName}
          businessLogo={businessLogo}
        />
      </Card.Content>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,1fr)]">
        <div className="space-y-6">
          {detailsCard}
          {modifiersCard}
        </div>
        <div className="space-y-6">{themeCard}</div>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="ghost" onPress={() => router.push('/dashboard')}>
          {t('cancel')}
        </Button>
        <Button
          form="edit-program-form"
          type="submit"
          className={saveState === 'success' ? 'bg-success text-success-foreground' : ''}
          onPress={() => undefined}
          isDisabled={saveState !== 'idle' || !isDirty || methods.length === 0}
        >
          {saveState === 'loading' ? t('saving') : null}
          {saveState === 'success' ? (
            <>
              <Check size={16} /> {t('saved')}
            </>
          ) : null}
          {saveState === 'idle' ? t('save') : null}
        </Button>
      </div>
      <p className="sr-only" aria-live="polite">
        {saveState === 'loading' ? t('saving') : saveState === 'success' ? t('saved') : ''}
      </p>
    </div>
  );
}
