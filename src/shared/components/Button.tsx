import { type ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "./utils";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const base = "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
    const variants = {
      default: "bg-brand-600 text-white hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-400",
      destructive: "bg-danger text-white hover:bg-danger/90",
      outline: "border border-border-default bg-bg-elevated hover:bg-bg-subtle dark:bg-dark-border dark:hover:bg-dark-subtle",
      secondary: "bg-bg-subtle text-text-primary hover:bg-bg-secondary dark:bg-dark-subtle dark:hover:bg-dark-secondary",
      ghost: "hover:bg-bg-subtle hover:text-text-primary dark:hover:bg-dark-subtle",
      link: "text-brand-600 underline-offset-4 hover:underline dark:text-brand-500",
    };
    const sizes = {
      default: "h-10 px-4 py-2",
      sm: "h-9 rounded-md px-3",
      lg: "h-11 rounded-md px-8",
      icon: "h-10 w-10",
    };
    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";