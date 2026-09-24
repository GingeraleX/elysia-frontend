import * as React from "react";

import { cn } from "@/lib/utils";
import { Input } from "./input";

/**
 * Field — a labelled control.
 *
 * A field is three things in a fixed order: the label that names the control,
 * the control itself, and the hint that explains it. The order is the whole
 * point — a form whose hint sits above its input reads as a different form.
 */
const Field = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col gap-1.5", className)} {...props} />
  ),
);
Field.displayName = "Field";

/** The label of a field. It is bound to its control by `htmlFor`. */
const FieldLabel = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label ref={ref} className={cn("text-xs text-secondary", className)} {...props} />
  ),
);
FieldLabel.displayName = "FieldLabel";

/** The hint of a field: the sentence under the control that says what to do. */
const FieldHint = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("text-[11px] text-secondary/70", className)} {...props} />
));
FieldHint.displayName = "FieldHint";

export interface TextFieldProps extends React.ComponentProps<typeof Input> {
  /** The id of the control. The label is bound to it. */
  id: string;
  /** The label that names the control. */
  label: React.ReactNode;
  /** The optional hint under the control. */
  hint?: React.ReactNode;
  /** Classes for the label, for the caller that has to say more. */
  labelClassName?: string;
}

/**
 * A labelled text field.
 *
 * The control is the application's `Input`, not a bare `<input>`: the shared
 * primitive carries the focus ring, the disabled state and the placeholder
 * colour, and a form that types its own input is a form that drifts from the
 * rest of the application.
 */
const TextField = React.forwardRef<HTMLInputElement, TextFieldProps>(
  ({ id, label, hint, labelClassName, className, ...props }, ref) => (
    <Field>
      <FieldLabel htmlFor={id} className={labelClassName}>
        {label}
      </FieldLabel>
      <Input id={id} ref={ref} className={className} {...props} />
      {hint && <FieldHint>{hint}</FieldHint>}
    </Field>
  ),
);
TextField.displayName = "TextField";

export { Field, FieldHint, FieldLabel, TextField };
