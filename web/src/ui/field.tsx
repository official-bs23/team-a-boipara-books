import { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, useId } from 'react';

interface Common {
  label: string;
  /** A short help line under the input. */
  hint?: string;
  /** The API's message for this field; it is read out with the input. */
  error?: string;
}

function Wrapper({ id, label, hint, error, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

function describe(id: string, { hint, error }: Common) {
  const ids = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': ids || undefined };
}

type FieldProps = Common & InputHTMLAttributes<HTMLInputElement>;

/** A labelled input. */
export function Field({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  const common = { label, hint, error };
  return (
    <Wrapper id={id} {...common}>
      <input {...input} {...describe(id, common)} />
    </Wrapper>
  );
}

type SelectProps = Common & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] };

/** A labelled list of choices. */
export function Select({ label, hint, error, options, ...select }: SelectProps) {
  const id = useId();
  const common = { label, hint, error };
  return (
    <Wrapper id={id} {...common}>
      <select {...select} {...describe(id, common)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Wrapper>
  );
}

/** A labelled checkbox; the whole line can be tapped. */
export function Checkbox({ label, hint, error, ...input }: FieldProps) {
  const id = useId();
  const common = { label, hint, error };
  return (
    <div className="field">
      <label className="checkbox">
        <input type="checkbox" {...input} {...describe(id, common)} />
        {label}
      </label>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
