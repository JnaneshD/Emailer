import { useState, useEffect, useRef, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

interface RecipientChipInputProps {
  value: string;
  onChange: (raw: string) => void;
  validEmails: string[];
  invalidEmails: string[];
}

export function RecipientChipInput({
  value,
  onChange,
  validEmails,
  invalidEmails,
}: RecipientChipInputProps) {
  const [inputVal, setInputVal] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync internal state with external prop changes (e.g. form resets)
  useEffect(() => {
    setInputVal(value);
  }, [value]);

  // Build chips from the valid/invalid lists
  const hasChips = validEmails.length > 0 || invalidEmails.length > 0;

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value;
    setInputVal(v);
    onChange(v);
  };

  const removeValid = (email: string) => {
    const remaining = validEmails.filter(e => e !== email);
    const invalid = invalidEmails;
    const newRaw = [...remaining, ...invalid].join(', ');
    setInputVal(newRaw);
    onChange(newRaw);
  };

  const removeInvalid = (email: string) => {
    const valid = validEmails;
    const remaining = invalidEmails.filter(e => e !== email);
    const newRaw = [...valid, ...remaining].join(', ');
    setInputVal(newRaw);
    onChange(newRaw);
  };

  return (
    <div className="space-y-3">
      <textarea
        ref={textareaRef}
        value={inputVal}
        onChange={handleChange}
        placeholder="Paste emails here: comma or newline separated&#10;e.g. john@oracle.com, jane@oracle.com"
        rows={3}
        className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-sm
                   focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent
                   resize-none transition-all duration-200 font-mono placeholder-muted-foreground"
      />

      {/* Live chip display */}
      {hasChips && (
        <div className="space-y-2">
          {/* Valid chips */}
          {validEmails.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {validEmails.map(email => (
                <span
                  key={email}
                  className="chip bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pop-in"
                >
                  <span className="text-emerald-500">✓</span>
                  <span className="font-mono">{email}</span>
                  <button
                    type="button"
                    onClick={() => removeValid(email)}
                    className="ml-0.5 text-emerald-400 hover:text-emerald-600 transition-colors rounded-full"
                    aria-label={`Remove ${email}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Invalid chips */}
          {invalidEmails.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {invalidEmails.map(email => (
                <span
                  key={email}
                  className="chip bg-red-50 text-red-700 border border-red-200 animate-pop-in"
                >
                  <span className="text-red-400">✕</span>
                  <span className="font-mono">{email}</span>
                  <button
                    type="button"
                    onClick={() => removeInvalid(email)}
                    className="ml-0.5 text-red-400 hover:text-red-600 transition-colors"
                    aria-label={`Remove ${email}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Summary */}
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-emerald-600">{validEmails.length} valid</span>
            {invalidEmails.length > 0 && (
              <span className="font-medium text-red-500 ml-2">{invalidEmails.length} invalid (will be rejected)</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
