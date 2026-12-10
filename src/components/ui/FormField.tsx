import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

interface BaseFieldProps {
  label: string;
  id: string;
  hint?: string;
  error?: string;
}

const CONTROL_BASE =
  "mt-1.5 block w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900 disabled:bg-zinc-50 disabled:text-zinc-500";

export function Input({
  label,
  id,
  hint,
  error,
  className = "",
  ...props
}: BaseFieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-zinc-700">
        {label}
        {props.required ? <span className="ml-0.5 text-red-600">*</span> : null}
      </label>
      <input id={id} className={`${CONTROL_BASE} ${className}`} {...props} />
      {hint && !error ? (
        <p className="mt-1 text-xs text-zinc-500">{hint}</p>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function Textarea({
  label,
  id,
  hint,
  error,
  className = "",
  ...props
}: BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-zinc-700">
        {label}
        {props.required ? <span className="ml-0.5 text-red-600">*</span> : null}
      </label>
      <textarea
        id={id}
        className={`${CONTROL_BASE} min-h-24 resize-y ${className}`}
        {...props}
      />
      {hint && !error ? (
        <p className="mt-1 text-xs text-zinc-500">{hint}</p>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function Select({
  label,
  id,
  hint,
  error,
  className = "",
  children,
  ...props
}: BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-zinc-700">
        {label}
        {props.required ? <span className="ml-0.5 text-red-600">*</span> : null}
      </label>
      <select id={id} className={`${CONTROL_BASE} ${className}`} {...props}>
        {children}
      </select>
      {hint && !error ? (
        <p className="mt-1 text-xs text-zinc-500">{hint}</p>
      ) : null}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
