import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type BaseProps = {
  label: string;
  help?: string | undefined;
  error?: string | undefined;
  optional?: boolean | undefined;
  className?: string | undefined;
};

function FieldFrame({
  label,
  help,
  error,
  optional,
  id,
  helpId,
  errorId,
  className,
  children,
}: BaseProps & {
  id: string;
  helpId: string;
  errorId: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
        {optional ? (
          <span className="ml-1 font-normal text-muted-foreground">(opcional)</span>
        ) : null}
      </Label>
      {help ? (
        <p id={helpId} className="text-sm text-muted-foreground">
          {help}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  label,
  help,
  error,
  optional,
  className,
  ...props
}: BaseProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <FieldFrame
      label={label}
      help={help}
      error={error}
      optional={optional}
      className={className}
      id={id}
      helpId={`${id}-help`}
      errorId={`${id}-error`}
    >
      <Input
        id={id}
        aria-describedby={cn(help && `${id}-help`, error && `${id}-error`) || undefined}
        aria-invalid={error ? true : undefined}
        className="min-h-[52px] rounded-xl bg-background text-base"
        {...props}
      />
    </FieldFrame>
  );
}

export function TextAreaField({
  label,
  help,
  error,
  optional,
  className,
  ...props
}: BaseProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldFrame
      label={label}
      help={help}
      error={error}
      optional={optional}
      className={className}
      id={id}
      helpId={`${id}-help`}
      errorId={`${id}-error`}
    >
      <Textarea
        id={id}
        rows={5}
        aria-describedby={cn(help && `${id}-help`, error && `${id}-error`) || undefined}
        aria-invalid={error ? true : undefined}
        className="rounded-xl bg-background text-base"
        {...props}
      />
    </FieldFrame>
  );
}
