import { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `main` for the one main action of a page or dialog, `danger` for a step that cannot be undone. */
  look?: 'main' | 'plain' | 'quiet' | 'danger';
}

export function Button({ look = 'plain', type = 'button', className = '', ...rest }: Props) {
  return <button type={type} className={`button button-${look} ${className}`.trim()} {...rest} />;
}
