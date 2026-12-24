import Link from "next/link";
import { cn } from "@/lib/cn";
import type { ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55 select-none";
const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-[inset_0_-1px_0_rgb(0_0_0/0.15)]",
  secondary: "border border-line-strong bg-surface text-ink-800 hover:bg-subtle hover:border-ink-300 active:bg-canvas",
  ghost: "text-ink-700 hover:bg-ink-900/5 active:bg-ink-900/10",
  danger: "bg-danger-600 text-white hover:bg-danger-700",
  subtle: "bg-brand-50 text-brand-800 hover:bg-brand-100",
};
const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-[15px]",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) {
  return cn(base, variants[variant], sizes[size], extra);
}

type BtnProps = ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode };
export function Button({ variant = "primary", size = "md", className, icon, children, type = "button", ...rest }: BtnProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}

type LinkBtnProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode };
export function LinkButton({ variant = "primary", size = "md", className, icon, children, ...rest }: LinkBtnProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
