import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'whatsapp' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

interface ActionButtonProps
  extends BaseProps,
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> {
  to?: undefined;
  href?: undefined;
}

interface LinkButtonProps extends BaseProps {
  to: string;
  href?: undefined;
  ariaLabel?: string;
  onClick?: () => void;
}

interface ExternalLinkButtonProps extends BaseProps {
  to?: undefined;
  href: string;
  target?: string;
  rel?: string;
  ariaLabel?: string;
  onClick?: () => void;
}

export type ButtonProps = ActionButtonProps | LinkButtonProps | ExternalLinkButtonProps;

export function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    className = '',
    children,
  } = props;

  const classes = [
    styles.btn,
    styles[variant],
    styles[size],
    fullWidth ? styles.fullWidth : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (typeof props.to === 'string') {
    return (
      <Link
        to={props.to}
        className={classes}
        aria-label={props.ariaLabel}
        onClick={props.onClick}
      >
        {children}
      </Link>
    );
  }

  if (typeof props.href === 'string') {
    const target = props.target ?? '_blank';
    const rel = props.rel ?? (target === '_blank' ? 'noopener noreferrer' : undefined);
    return (
      <a
        href={props.href}
        target={target}
        rel={rel}
        className={classes}
        aria-label={props.ariaLabel}
        onClick={props.onClick}
      >
        {children}
      </a>
    );
  }

  const {
    variant: _variant,
    size: _size,
    fullWidth: _fullWidth,
    className: _className,
    children: _children,
    type = 'button',
    ...rest
  } = props;

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
