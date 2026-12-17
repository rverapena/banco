import React, { useRef, useImperativeHandle, forwardRef } from 'react';

export function formatThousands(val: number | string | undefined | null): string {
  if (val === undefined || val === null || val === '') return '';
  const str = String(val).trim();
  const isNeg = str.startsWith('-');
  // Extract pure digits
  let cleanStr = str.replace(/\D/g, '');
  if (!cleanStr) return isNeg ? '-' : '';
  // Remove leading zeros if more than 1 digit (e.g. "0500" -> "500", but keep single "0")
  cleanStr = cleanStr.replace(/^0+(?=\d)/, '');
  // Format with dot as thousands separator (CLP standard without decimals)
  const formatted = cleanStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNeg ? `-${formatted}` : formatted;
}

export function parseThousands(formatted: string): number {
  if (!formatted) return 0;
  const isNeg = String(formatted).trim().startsWith('-');
  const digits = String(formatted).replace(/\D/g, '');
  if (!digits) return 0;
  const n = parseInt(digits, 10);
  return isNeg ? -n : n;
}

export function cleanDigits(val: string | number): string {
  if (val === undefined || val === null || val === '') return '';
  const isNeg = String(val).trim().startsWith('-');
  let digits = String(val).replace(/\D/g, '');
  digits = digits.replace(/^0+(?=\d)/, '');
  return (isNeg && digits ? '-' : '') + digits;
}

export interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string | number;
  onChange: (cleanValue: string, numericValue: number) => void;
  allowZero?: boolean;
  allowNegative?: boolean;
}

export const NumericInput = forwardRef<HTMLInputElement, NumericInputProps>(
  ({ value, onChange, onKeyDown, className, placeholder = '0', disabled, required, allowZero = true, allowNegative = false, ...restProps }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    const formattedDisplayValue = formatThousands(value);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const input = e.target;
      const rawValue = input.value;
      const selectionStart = input.selectionStart || 0;

      const isNeg = allowNegative && rawValue.trim().startsWith('-');

      // Count digits to the left of current cursor position
      const textBeforeCursor = rawValue.slice(0, selectionStart);
      const digitsBeforeCursor = textBeforeCursor.replace(/\D/g, '').length;

      // Extract pure digits
      let digits = rawValue.replace(/\D/g, '');
      if (digits.length > 1) {
        digits = digits.replace(/^0+(?=\d)/, '');
      }

      if (!allowZero && digits === '0') {
        digits = '';
      }

      const formatted = isNeg && digits ? `-${formatThousands(digits)}` : (isNeg ? '-' : formatThousands(digits));
      const cleanWithSign = isNeg && digits ? `-${digits}` : (isNeg ? '-' : digits);
      const numericVal = digits ? (isNeg ? -parseInt(digits, 10) : parseInt(digits, 10)) : 0;

      // Trigger change callback with clean digits string & number
      onChange(cleanWithSign, numericVal);

      // Restore cursor position smoothly
      requestAnimationFrame(() => {
        if (!inputRef.current) return;
        let newCursorPos = 0;
        if (digitsBeforeCursor === 0) {
          newCursorPos = 0;
        } else {
          let count = 0;
          for (let i = 0; i < formatted.length; i++) {
            if (/\d/.test(formatted[i])) {
              count++;
            }
            if (count === digitsBeforeCursor) {
              newCursorPos = i + 1;
              break;
            }
          }
          if (newCursorPos === 0 && count > 0) {
            newCursorPos = formatted.length;
          }
        }
        inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
      });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      const input = inputRef.current;
      if (input) {
        const { selectionStart, selectionEnd, value: currentVal } = input;

        // When pressing backspace right after a thousands dot (e.g. "1.|000")
        if (
          e.key === 'Backspace' &&
          selectionStart !== null &&
          selectionStart === selectionEnd &&
          selectionStart > 1 &&
          currentVal[selectionStart - 1] === '.'
        ) {
          e.preventDefault();
          // Remove the digit before the dot
          const before = currentVal.slice(0, selectionStart - 2);
          const after = currentVal.slice(selectionStart);
          let newDigits = (before + after).replace(/\D/g, '');
          if (newDigits.length > 1) {
            newDigits = newDigits.replace(/^0+(?=\d)/, '');
          }
          const formatted = formatThousands(newDigits);
          const numVal = newDigits ? parseInt(newDigits, 10) : 0;
          onChange(newDigits, numVal);

          const digitsBefore = before.replace(/\D/g, '').length;
          requestAnimationFrame(() => {
            if (!inputRef.current) return;
            let pos = 0;
            let count = 0;
            for (let i = 0; i < formatted.length; i++) {
              if (/\d/.test(formatted[i])) count++;
              if (count === digitsBefore) {
                pos = i + 1;
                break;
              }
            }
            inputRef.current.setSelectionRange(pos, pos);
          });
          return;
        }

        // When pressing delete right before a thousands dot (e.g. "1|.000")
        if (
          e.key === 'Delete' &&
          selectionStart !== null &&
          selectionStart === selectionEnd &&
          selectionStart < currentVal.length &&
          currentVal[selectionStart] === '.'
        ) {
          e.preventDefault();
          // Remove the digit after the dot
          const before = currentVal.slice(0, selectionStart);
          const after = currentVal.slice(selectionStart + 2);
          let newDigits = (before + after).replace(/\D/g, '');
          if (newDigits.length > 1) {
            newDigits = newDigits.replace(/^0+(?=\d)/, '');
          }
          const formatted = formatThousands(newDigits);
          const numVal = newDigits ? parseInt(newDigits, 10) : 0;
          onChange(newDigits, numVal);

          const digitsBefore = before.replace(/\D/g, '').length;
          requestAnimationFrame(() => {
            if (!inputRef.current) return;
            let pos = 0;
            let count = 0;
            for (let i = 0; i < formatted.length; i++) {
              if (/\d/.test(formatted[i])) count++;
              if (count === digitsBefore) {
                pos = i + 1;
                break;
              }
            }
            inputRef.current.setSelectionRange(pos, pos);
          });
          return;
        }
      }

      if (onKeyDown) {
        onKeyDown(e);
      }
    };

    return (
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={formattedDisplayValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={className}
        {...restProps}
      />
    );
  }
);

NumericInput.displayName = 'NumericInput';
