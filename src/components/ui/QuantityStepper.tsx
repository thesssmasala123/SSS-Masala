import { Minus, Plus } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import styles from './QuantityStepper.module.css';

interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  itemName: string;
  onChange: (nextQuantity: number) => void;
}

export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  itemName,
  onChange,
}: QuantityStepperProps) {
  const [draftValue, setDraftValue] = useState(String(value));

  useEffect(() => {
    setDraftValue(String(value));
  }, [value]);

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D+/g, '');
    if (!digitsOnly) {
      setDraftValue('');
      return;
    }

    const parsed = Number.parseInt(digitsOnly, 10);
    if (!Number.isFinite(parsed) || parsed < min) {
      setDraftValue(digitsOnly);
      return;
    }

    const clamped = Math.min(max, parsed);
    setDraftValue(String(clamped));
    onChange(clamped);
  };

  const handleInputBlur = () => {
    const parsed = Number.parseInt(draftValue, 10);
    if (!Number.isFinite(parsed) || parsed < min) {
      setDraftValue(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    setDraftValue(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(max, value + 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(min, value - 1));
    } else if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  return (
    <div className={styles.stepper} role="group" aria-label={`Quantity controls for ${itemName}`}>
      <button
        type="button"
        className={styles.stepperBtn}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Decrease quantity of ${itemName}`}
      >
        <Minus size={15} aria-hidden="true" />
      </button>
      <input
        type="text"
        role="spinbutton"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`Quantity for ${itemName}`}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        className={`${styles.value} tabular-nums`}
        value={draftValue}
        onChange={handleInputChange}
        onBlur={handleInputBlur}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className={styles.stepperBtn}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label={`Increase quantity of ${itemName}`}
      >
        <Plus size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
