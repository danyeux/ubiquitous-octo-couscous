'use client';

import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

type PressableFeedbackRenderProps = Omit<ComponentPropsWithoutRef<'button'>, 'disabled' | 'type'> & {
  children: ReactNode;
  'aria-disabled'?: 'true';
  'data-focus-visible'?: 'true';
  'data-hovered'?: 'true';
  'data-pressed'?: 'true';
  'data-slot': 'pressable-feedback';
};

type PressableFeedbackRootProps = ComponentPropsWithoutRef<'button'> & {
  isDisabled?: boolean;
  render?: (props: PressableFeedbackRenderProps) => ReactNode;
};

type PressableFeedbackSweep = 'right' | 'left' | 'down' | 'up';

type PressableFeedbackRippleProps = ComponentPropsWithoutRef<'span'> & {
  duration?: number;
  hoverOpacity?: number;
  pressedOpacity?: number;
  minimumPressDuration?: number;
  isDisabled?: boolean;
  style?: CSSProperties;
};

type PressableFeedbackHoldConfirmProps = ComponentPropsWithoutRef<'div'> & {
  duration?: number;
  releaseDuration?: number;
  sweep?: PressableFeedbackSweep;
  resetOnComplete?: boolean;
  isDisabled?: boolean;
  onComplete?: () => void;
};

type PressableFeedbackProgressFeedbackProps = ComponentPropsWithoutRef<'div'> & {
  duration?: number;
  releaseDuration?: number;
  sweep?: PressableFeedbackSweep;
  autoReset?: boolean;
  resetDelay?: number;
  isDisabled?: boolean;
  onComplete?: () => void;
  onReset?: () => void;
};

type PressableFeedbackContextValue = {
  activationCount: number;
  disabled: boolean;
  focusVisible: boolean;
  hovered: boolean;
  pressed: boolean;
};

type FallbackInteractionState = {
  activationCount: number;
  disabled: boolean;
  focusVisible: boolean;
  hovered: boolean;
  pressed: boolean;
};

const PressableFeedbackContext = createContext<PressableFeedbackContextValue | null>(null);

function cx(...classes: Array<string | undefined | false>) {
  return classes.filter(Boolean).join(' ');
}

function mergeHandlers<E>(own?: (event: E) => void, incoming?: (event: E) => void) {
  return (event: E) => {
    own?.(event);
    incoming?.(event);
  };
}

function isDisabledElement(element: HTMLElement | null) {
  if (!element) {
    return false;
  }

  if ('disabled' in element && typeof (element as HTMLButtonElement).disabled === 'boolean') {
    return (element as HTMLButtonElement).disabled;
  }

  return element.getAttribute('aria-disabled') === 'true';
}

function useParentElement<T extends HTMLElement>(ref: React.RefObject<T | null>) {
  const [parent, setParent] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setParent(ref.current?.parentElement ?? null);
  }, []);

  return parent;
}

function useFallbackInteractionState<T extends HTMLElement>(ref: React.RefObject<T | null>) {
  const parent = useParentElement(ref);
  const [state, setState] = useState<FallbackInteractionState>({
    activationCount: 0,
    disabled: false,
    focusVisible: false,
    hovered: false,
    pressed: false,
  });

  useEffect(() => {
    const interactiveParent = parent;

    if (!interactiveParent) {
      return;
    }

    function syncDisabled() {
      setState((current) => ({
        ...current,
        disabled: isDisabledElement(interactiveParent),
      }));
    }

    function handlePointerEnter() {
      syncDisabled();
      setState((current) => ({ ...current, hovered: true }));
    }

    function handlePointerLeave() {
      setState((current) => ({
        ...current,
        hovered: false,
        pressed: false,
      }));
    }

    function handlePointerDown(event: PointerEvent) {
      syncDisabled();

      if (event.button !== 0 || isDisabledElement(interactiveParent)) {
        return;
      }

      setState((current) => ({ ...current, pressed: true }));
    }

    function handlePointerUp() {
      setState((current) => ({ ...current, pressed: false }));
    }

    function handlePointerCancel() {
      setState((current) => ({ ...current, pressed: false }));
    }

    function handleFocus() {
      setState((current) => ({
        ...current,
        focusVisible: interactiveParent?.matches(':focus-visible') ?? false,
      }));
    }

    function handleBlur() {
      setState((current) => ({ ...current, focusVisible: false }));
    }

    function handleClick() {
      syncDisabled();

      if (isDisabledElement(interactiveParent)) {
        return;
      }

      setState((current) => ({
        ...current,
        activationCount: current.activationCount + 1,
      }));
    }

    syncDisabled();

    interactiveParent.addEventListener('pointerenter', handlePointerEnter);
    interactiveParent.addEventListener('pointerleave', handlePointerLeave);
    interactiveParent.addEventListener('pointerdown', handlePointerDown);
    interactiveParent.addEventListener('pointerup', handlePointerUp);
    interactiveParent.addEventListener('pointercancel', handlePointerCancel);
    interactiveParent.addEventListener('focus', handleFocus);
    interactiveParent.addEventListener('blur', handleBlur);
    interactiveParent.addEventListener('click', handleClick);

    return () => {
      interactiveParent.removeEventListener('pointerenter', handlePointerEnter);
      interactiveParent.removeEventListener('pointerleave', handlePointerLeave);
      interactiveParent.removeEventListener('pointerdown', handlePointerDown);
      interactiveParent.removeEventListener('pointerup', handlePointerUp);
      interactiveParent.removeEventListener('pointercancel', handlePointerCancel);
      interactiveParent.removeEventListener('focus', handleFocus);
      interactiveParent.removeEventListener('blur', handleBlur);
      interactiveParent.removeEventListener('click', handleClick);
    };
  }, [parent]);

  return state;
}

function useInteractionState<T extends HTMLElement>(ref: React.RefObject<T | null>) {
  const context = useContext(PressableFeedbackContext);
  const fallback = useFallbackInteractionState(ref);

  return context ?? fallback;
}

function PressableFeedbackRoot({
  children,
  className,
  isDisabled = false,
  onBlur,
  onClick,
  onFocus,
  onMouseEnter,
  onMouseLeave,
  onPointerCancel,
  onPointerDown,
  onPointerUp,
  render,
  type,
  ...props
}: PressableFeedbackRootProps) {
  const [activationCount, setActivationCount] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focusVisible, setFocusVisible] = useState(false);

  const contextValue: PressableFeedbackContextValue = {
    activationCount,
    disabled: isDisabled,
    focusVisible,
    hovered,
    pressed,
  };

  const renderProps: PressableFeedbackRenderProps = {
    ...props,
    'aria-disabled': isDisabled ? 'true' : undefined,
    'data-focus-visible': focusVisible ? 'true' : undefined,
    'data-hovered': hovered ? 'true' : undefined,
    'data-pressed': pressed ? 'true' : undefined,
    'data-slot': 'pressable-feedback',
    children,
    className: cx('pressable-feedback', className),
    onBlur: mergeHandlers<React.FocusEvent<HTMLButtonElement>>(() => {
      setFocusVisible(false);
    }, onBlur) as PressableFeedbackRenderProps['onBlur'],
    onClick: mergeHandlers<React.MouseEvent<HTMLButtonElement>>(() => {
      if (!isDisabled) {
        setActivationCount((current) => current + 1);
      }
    }, onClick) as PressableFeedbackRenderProps['onClick'],
    onFocus: mergeHandlers<React.FocusEvent<HTMLButtonElement>>((event) => {
      setFocusVisible(event.currentTarget.matches(':focus-visible'));
    }, onFocus) as PressableFeedbackRenderProps['onFocus'],
    onMouseEnter: mergeHandlers<React.MouseEvent<HTMLButtonElement>>(() => {
      setHovered(true);
    }, onMouseEnter) as PressableFeedbackRenderProps['onMouseEnter'],
    onMouseLeave: mergeHandlers<React.MouseEvent<HTMLButtonElement>>(() => {
      setHovered(false);
      setPressed(false);
    }, onMouseLeave) as PressableFeedbackRenderProps['onMouseLeave'],
    onPointerCancel: mergeHandlers<React.PointerEvent<HTMLButtonElement>>(() => {
      setPressed(false);
    }, onPointerCancel) as PressableFeedbackRenderProps['onPointerCancel'],
    onPointerDown: mergeHandlers<React.PointerEvent<HTMLButtonElement>>(() => {
      if (!isDisabled) {
        setPressed(true);
      }
    }, onPointerDown) as PressableFeedbackRenderProps['onPointerDown'],
    onPointerUp: mergeHandlers<React.PointerEvent<HTMLButtonElement>>(() => {
      setPressed(false);
    }, onPointerUp) as PressableFeedbackRenderProps['onPointerUp'],
  };

  const content = render ? (
    render(renderProps)
  ) : (
    <button {...renderProps} disabled={isDisabled} type={type ?? 'button'} />
  );

  return <PressableFeedbackContext.Provider value={contextValue}>{content}</PressableFeedbackContext.Provider>;
}

type PressableFeedbackHighlightProps = ComponentPropsWithoutRef<'div'>;

function PressableFeedbackHighlight({ className, ...props }: PressableFeedbackHighlightProps) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={cx('pressable-feedback__highlight', className)}
      data-slot="pressable-feedback-highlight"
    />
  );
}

function PressableFeedbackRipple({
  className,
  duration = 150,
  hoverOpacity = 0.08,
  isDisabled = false,
  minimumPressDuration = 225,
  pressedOpacity = 0.12,
  style,
  ...props
}: PressableFeedbackRippleProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const interaction = useInteractionState(ref);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartTimeRef = useRef<number | null>(null);
  const [displayPressed, setDisplayPressed] = useState(false);

  useEffect(() => {
    function clearPressTimeout() {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    }

    if (isDisabled || interaction.disabled) {
      clearPressTimeout();
      pressStartTimeRef.current = null;
      setDisplayPressed(false);
      return;
    }

    if (interaction.pressed) {
      clearPressTimeout();
      pressStartTimeRef.current = Date.now();
      setDisplayPressed(true);
      return;
    }

    if (pressStartTimeRef.current == null) {
      setDisplayPressed(false);
      return;
    }

    const elapsed = Date.now() - pressStartTimeRef.current;
    const remaining = Math.max(0, minimumPressDuration - elapsed);

    clearPressTimeout();

    if (remaining === 0) {
      pressStartTimeRef.current = null;
      setDisplayPressed(false);
      return;
    }

    timeoutRef.current = setTimeout(() => {
      pressStartTimeRef.current = null;
      timeoutRef.current = null;
      setDisplayPressed(false);
    }, remaining);

    return clearPressTimeout;
  }, [interaction.disabled, interaction.pressed, isDisabled, minimumPressDuration]);

  return (
    <span
      {...props}
      ref={ref}
      aria-disabled={isDisabled || interaction.disabled || undefined}
      className={cx('pressable-feedback__ripple', className)}
      data-slot="pressable-feedback-ripple"
      style={{
        '--pressable-feedback-ripple-duration': `${duration}ms`,
        '--pressable-feedback-ripple-hover-opacity': hoverOpacity,
        '--pressable-feedback-ripple-pressed-opacity': pressedOpacity,
        ...style,
      } as CSSProperties}
    >
      <span
        className={cx(
          'pressable-feedback__ripple-surface',
          interaction.hovered && !(isDisabled || interaction.disabled) && '--hover',
          displayPressed && '--press',
        )}
      />
    </span>
  );
}

function PressableFeedbackHoldConfirm({
  children,
  className,
  duration = 2000,
  isDisabled = false,
  onComplete,
  releaseDuration = 200,
  resetOnComplete = true,
  style,
  sweep = 'right',
  ...props
}: PressableFeedbackHoldConfirmProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const interaction = useInteractionState(ref);
  const completeRef = useRef(false);
  const previousPressedRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    function clearTimer() {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    }

    function resetState() {
      setIsHolding(false);
      setIsComplete(false);
      completeRef.current = false;
    }

    if (isDisabled || interaction.disabled) {
      clearTimer();
      resetState();
      previousPressedRef.current = false;
      return;
    }

    if (interaction.pressed && !previousPressedRef.current && !(isComplete && !resetOnComplete)) {
      clearTimer();
      completeRef.current = false;
      setIsComplete(false);
      setIsHolding(true);
      timeoutRef.current = setTimeout(() => {
        completeRef.current = true;
        setIsHolding(false);
        setIsComplete(true);
        timeoutRef.current = null;
        onComplete?.();
      }, duration);
    }

    if (!interaction.pressed && previousPressedRef.current) {
      clearTimer();

      if (completeRef.current) {
        if (resetOnComplete) {
          resetState();
        }
      } else {
        setIsHolding(false);
      }
    }

    previousPressedRef.current = interaction.pressed;

    return clearTimer;
  }, [duration, interaction.disabled, interaction.pressed, isComplete, isDisabled, onComplete, resetOnComplete]);

  return (
    <div
      {...props}
      ref={ref}
      className={cx('pressable-feedback__hold-confirm', className)}
      data-complete={isComplete ? 'true' : undefined}
      data-holding={isHolding ? 'true' : undefined}
      data-slot="pressable-feedback-hold-confirm"
      data-sweep={sweep}
      style={{
        '--pressable-feedback-hold-confirm-duration': `${duration}ms`,
        '--pressable-feedback-hold-confirm-release-duration': `${releaseDuration}ms`,
        ...style,
      } as CSSProperties}
    >
      {children}
    </div>
  );
}

function PressableFeedbackProgressFeedback({
  autoReset = true,
  children,
  className,
  duration = 2000,
  isDisabled = false,
  onComplete,
  onReset,
  releaseDuration = 300,
  resetDelay = 1500,
  style,
  sweep = 'right',
  ...props
}: PressableFeedbackProgressFeedbackProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const interaction = useInteractionState(ref);
  const previousActivationRef = useRef(interaction.activationCount);
  const progressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isProgressing, setIsProgressing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    function clearTimers() {
      if (progressTimeoutRef.current) {
        clearTimeout(progressTimeoutRef.current);
        progressTimeoutRef.current = null;
      }

      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
        resetTimeoutRef.current = null;
      }
    }

    function resetState() {
      setIsProgressing(false);
      setIsComplete(false);
      onReset?.();
    }

    if (isDisabled || interaction.disabled) {
      clearTimers();
      setIsProgressing(false);
      previousActivationRef.current = interaction.activationCount;
      return;
    }

    if (interaction.activationCount !== previousActivationRef.current) {
      previousActivationRef.current = interaction.activationCount;

      clearTimers();
      setIsComplete(false);
      setIsProgressing(true);

      progressTimeoutRef.current = setTimeout(() => {
        setIsProgressing(false);
        setIsComplete(true);
        progressTimeoutRef.current = null;
        onComplete?.();

        if (autoReset) {
          resetTimeoutRef.current = setTimeout(() => {
            resetState();
            resetTimeoutRef.current = null;
          }, resetDelay);
        }
      }, duration);
    }

    return clearTimers;
  }, [autoReset, duration, interaction.activationCount, interaction.disabled, isDisabled, onComplete, onReset, resetDelay]);

  return (
    <div
      {...props}
      ref={ref}
      className={cx('pressable-feedback__progress-feedback', className)}
      data-complete={isComplete ? 'true' : undefined}
      data-progressing={isProgressing ? 'true' : undefined}
      data-slot="pressable-feedback-progress-feedback"
      data-sweep={sweep}
      style={{
        '--pressable-feedback-progress-feedback-duration': `${duration}ms`,
        '--pressable-feedback-progress-feedback-release-duration': `${releaseDuration}ms`,
        ...style,
      } as CSSProperties}
    >
      {children}
    </div>
  );
}

/** @deprecated Use the equivalent from `@heroui-pro/react` instead. Kept as reference; not imported anywhere. */
export const PressableFeedback = Object.assign(PressableFeedbackRoot, {
  Highlight: PressableFeedbackHighlight,
  Ripple: PressableFeedbackRipple,
  HoldConfirm: PressableFeedbackHoldConfirm,
  ProgressFeedback: PressableFeedbackProgressFeedback,
  Root: PressableFeedbackRoot,
});

export {
  PressableFeedbackHighlight,
  PressableFeedbackHoldConfirm,
  PressableFeedbackProgressFeedback,
  PressableFeedbackRipple,
  PressableFeedbackRoot,
};

export type {
  PressableFeedbackHighlightProps,
  PressableFeedbackHoldConfirmProps,
  PressableFeedbackProgressFeedbackProps,
  PressableFeedbackRenderProps,
  PressableFeedbackRippleProps,
  PressableFeedbackRootProps,
  PressableFeedbackSweep,
};
