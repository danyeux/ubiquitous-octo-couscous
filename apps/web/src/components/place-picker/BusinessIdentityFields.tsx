'use client';

import { Button, Input, Label, TextField } from '@heroui/react';

export interface BusinessIdentityFieldsProps {
  nameLabel: string;
  namePlaceholder: string;
  name: string;
  onNameChange: (next: string) => void;
  continueLabel: string;
  continuePendingLabel: string;
  onContinue: () => void;
  disabled: boolean;
  pending: boolean;
}

const MAX_BUSINESS_NAME = 80;

export function BusinessIdentityFields({
  nameLabel,
  namePlaceholder,
  name,
  onNameChange,
  continueLabel,
  continuePendingLabel,
  onContinue,
  disabled,
  pending,
}: BusinessIdentityFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <TextField name="business_name" type="text">
        <Label>{nameLabel}</Label>
        <Input
          placeholder={namePlaceholder}
          value={name}
          maxLength={MAX_BUSINESS_NAME}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onNameChange(e.target.value)}
        />
      </TextField>

      <Button
        onPress={onContinue}
        isPending={pending}
        isDisabled={disabled}
        className="w-full"
      >
        {pending ? continuePendingLabel : continueLabel}
      </Button>
    </div>
  );
}
