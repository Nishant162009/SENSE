import { useId } from 'react';

interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface Props<T extends string> {
  legend: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  description?: string;
}

export default function RadioGroup<T extends string>({ legend, value, options, onChange, description }: Props<T>) {
  const name = useId();
  const descId = `${name}-desc`;
  return (
    <fieldset aria-describedby={description ? descId : undefined}>
      <legend className="mb-1 text-lg font-semibold">{legend}</legend>
      {description && (
        <p id={descId} className="mb-3 max-w-prose text-muted">
          {description}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md border border-ctl px-4 py-2 ${
              value === o.value ? 'bg-tint' : 'bg-surface'
            }`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="h-5 w-5 accent-accent"
            />
            <span>
              <span className="font-semibold">{o.label}</span>
              {o.hint && <span className="block text-sm text-muted">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
