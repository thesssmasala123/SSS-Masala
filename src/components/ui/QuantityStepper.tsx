import { Minus, Plus } from 'lucide-react';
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
  return (
    <div className={styles.stepper} role="group" aria-label={`Quantity for ${itemName}`}>
      <button
        type="button"
        className={styles.stepperBtn}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label={`Decrease quantity of ${itemName}`}
      >
        <Minus size={15} aria-hidden="true" />
      </button>
      <span className={`${styles.value} tabular-nums`} aria-live="polite">
        {value}
      </span>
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
