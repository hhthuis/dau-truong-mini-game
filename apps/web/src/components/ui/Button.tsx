import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'surface' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  disabledReason?: string;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabledReason,
  disabled,
  className = '',
  children,
  ...rest
}) => {
  const sizeClass = size === 'lg' ? 'arcade-btn--lg' : size === 'sm' ? 'arcade-btn--sm' : '';
  const widthClass = fullWidth ? 'arcade-btn--full' : '';
  const btn = (
    <button
      type="button"
      disabled={disabled}
      title={disabled && disabledReason ? disabledReason : rest.title}
      className={`arcade-btn arcade-btn--${variant} ${sizeClass} ${widthClass} ${className}`.trim()}
      {...rest}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  );

  if (disabled && disabledReason) {
    return (
      <span className={`btn-with-reason ${fullWidth ? 'btn-with-reason--full' : ''}`.trim()}>
        {btn}
        <span className="btn-disabled-reason">{disabledReason}</span>
      </span>
    );
  }

  return btn;
};
