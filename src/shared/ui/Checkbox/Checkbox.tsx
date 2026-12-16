'use client';
import s from './Checkbox.module.scss';
import { useId, type ChangeEventHandler, type ReactNode } from 'react';
import { InputCircle } from '@/shared/ui/InputCircle/InputCircle';

export type CheckboxProps = {
  checked: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
  label?: ReactNode;
  disabled?: boolean;
};

export const Checkbox = ({ checked, onChange, label, disabled = false }: CheckboxProps) => {
  const checkboxId = useId();

  return (
    <div className={s.checkboxWrapper}>
      <InputCircle>
        <input
          id={checkboxId}
          onChange={onChange}
          disabled={disabled}
          className={`${s.checkbox} ${checked ? s.checked : ''}`}
          type="checkbox"
          checked={checked}
        />
      </InputCircle>

      {label && (
        <label htmlFor={checkboxId} className={s.label}>
          {label}
        </label>
      )}
    </div>
  );
};
