'use client';

import type { ComponentProps } from 'react';
import { PressableFeedback } from '@heroui-pro/react';

type PressableFeedbackHighlightProps = ComponentProps<typeof PressableFeedback.Highlight>;

export function PressableFeedbackHighlight(props: PressableFeedbackHighlightProps) {
  return <PressableFeedback.Highlight {...props} />;
}
