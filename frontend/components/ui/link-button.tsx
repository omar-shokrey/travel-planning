import Link from 'next/link';
import type { ComponentProps } from 'react';
import {
  type ButtonSize,
  type ButtonVariant,
  buttonClass,
} from './button-styles';

interface LinkButtonProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** A link that looks like a button. It opens a page; it does not run an action. */
export function LinkButton({
  variant,
  size,
  className,
  ...props
}: LinkButtonProps) {
  return (
    <Link {...props} className={buttonClass({ variant, size, className })} />
  );
}
