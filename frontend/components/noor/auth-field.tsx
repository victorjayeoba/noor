"use client";

import { useState, type InputHTMLAttributes } from "react";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/outline";

// The two inputs on /join and /reset. A --raised well, no border, a 1px chalk
// ring on focus and an --alert ring when the field is the one in error. The
// 120ms ring transition is the "micro" timing in docs/motion.md — it is the
// focus state, not decoration.

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; invalid?: boolean };

const well = (invalid: boolean | undefined, extra: string) =>
  `w-full rounded-md bg-raised py-[0.95rem] text-[16px] text-paper outline-none ring-1 transition-[box-shadow,--tw-ring-color] duration-[120ms] placeholder:text-muted focus:ring-chalk ${
    invalid ? "ring-alert" : "ring-transparent"
  } ${extra}`;

export function AuthInput({ label, invalid, className, ...rest }: Props) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="sr-only">{label}</span>
      <input placeholder={label} aria-invalid={invalid} className={well(invalid, "px-5")} {...rest} />
    </label>
  );
}

export function AuthPassword({ label, invalid, className, ...rest }: Props) {
  const [reveal, setReveal] = useState(false);
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="sr-only">{label}</span>
      <span className="relative block">
        <input
          type={reveal ? "text" : "password"}
          placeholder={label}
          aria-invalid={invalid}
          className={well(invalid, "pl-5 pr-14")}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setReveal((v) => !v)}
          aria-label={reveal ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-14 items-center justify-center text-muted"
        >
          {reveal ? <EyeSlashIcon className="size-5" /> : <EyeIcon className="size-5" />}
        </button>
      </span>
    </label>
  );
}
