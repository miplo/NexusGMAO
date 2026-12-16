import type { InputHTMLAttributes } from "react";
import { cn } from "./utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({ className, type, label, id, ...props }: InputProps) {
  const input = (
    <input
      id={id}
      type={type}
      className={cn(
        "flex h-10 w-full rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-dark-elevated dark:text-text-primary dark:border-dark-border",
        className,
      )}
      {...props}
    />
  );
  if (!label) return input;
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {input}
    </label>
  );
}
