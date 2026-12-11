"use client";

import { forwardRef, useId, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { motionTokens } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import styles from "./password-field.module.css";

export interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  labelRight?: ReactNode;
  description?: string;
  error?: string;
  showStrength?: boolean;
  strengthValue?: string;
}

function EyeMorph({ slashed }: { slashed: boolean }) {
  const reduced = useReducedMotion();
  const maskId = `eye-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const slash = { pathLength: slashed ? 1 : 0, opacity: slashed ? 1 : 0 };
  const transition = reduced
    ? { duration: 0 }
    : {
        pathLength: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.standard] },
        opacity: { duration: motionTokens.duration.instant },
      };

  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="white" stroke="none" />
        <motion.path
          d="M2 2l20 20"
          stroke="black"
          strokeWidth={5}
          initial={false}
          animate={slash}
          transition={transition}
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
        <circle cx="12" cy="12" r="3" />
      </g>
      <motion.path d="M2 2l20 20" initial={false} animate={slash} transition={transition} />
    </svg>
  );
}

function passwordScore(password: string) {
  if (!password) return 0;
  return [
    password.length >= 8,
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d|[^\w\s]/.test(password),
  ].filter(Boolean).length;
}

const STRENGTH_TONES = ["", "weak", "fair", "good", "strong"] as const;
const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"] as const;

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  {
    label,
    labelRight,
    description,
    error,
    showStrength = false,
    strengthValue = "",
    id,
    className,
    ...props
  },
  ref
) {
  const generated = useId();
  const controlId = id ?? generated;
  const [visible, setVisible] = useState(false);
  const [toggled, setToggled] = useState(false);
  const score = showStrength ? passwordScore(strengthValue) : 0;
  const tone = STRENGTH_TONES[score] ?? "";

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={controlId}>{label}</label>
        {labelRight}
      </div>
      <div className={styles.shell}>
        <input
          {...props}
          ref={ref}
          id={controlId}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          data-reveal={toggled ? (visible ? "shown" : "hidden") : undefined}
          className={cn(styles.input, className)}
        />
        <button
          type="button"
          className={styles.toggle}
          onClick={() => {
            setVisible((current) => !current);
            setToggled(true);
          }}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          <EyeMorph slashed={visible} />
        </button>
      </div>

      {(error || description || showStrength) && (
        <div className={styles.metaRow}>
          <span className={error ? styles.errorText : styles.hint}>
            {error
              ? error
              : showStrength && strengthValue
                ? `${STRENGTH_LABELS[Math.max(score, 1)]} password`
                : description}
          </span>
          {showStrength && (
            <div className={styles.bars} aria-hidden="true">
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className={styles.bar}
                  data-active={score >= level ? tone : undefined}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
