import React from "react";
import classNames from "classnames";

const Button = ({
  children,
  variant = "primary",
  size = "medium",
  fullWidth = false,
  disabled = false,
  onClick,
  className,
  type = "button",
  ...rest
}) => {
  const variants = {
    primary:
      "bg-diu-navy hover:bg-diu-navy-dark text-white dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark",
    emerald:
      "bg-diu-emerald hover:bg-diu-emerald-dark text-white",
    secondary:
      "bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-100",
    outline:
      "border border-diu-navy/30 text-diu-navy hover:bg-diu-navy hover:text-white dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800",
    danger:
      "bg-red-600 hover:bg-red-700 text-white",
  };

  const sizes = {
    small: "px-3 py-1.5 text-sm",
    medium: "px-4 py-2.5 text-sm sm:text-base",
    large: "px-6 py-3 text-base",
  };

  const buttonClass = classNames(
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-diu-emerald disabled:opacity-50 disabled:cursor-not-allowed",
    variants[variant] || variants.primary,
    sizes[size] || sizes.medium,
    fullWidth ? "w-full" : "",
    className
  );

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={buttonClass}
      {...rest}
    >
      {children}
    </button>
  );
};

export default Button;
