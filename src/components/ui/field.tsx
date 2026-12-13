import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: ReactNode }

/** Campo de formulário acessível (label ligado ao input, erro anunciado). Fonte 16px evita zoom no iPhone. */
export function Field({ label, error, hint, className, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={cn('h-11 rounded-lg border border-neutral-300 bg-white px-3 text-base outline-none focus:border-neutral-900 aria-invalid:border-red-500', className)}
        {...props}
      />
      {(error || hint) && (
        <p id={`${id}-msg`} className={cn('text-sm', error ? 'text-red-600' : 'text-neutral-500')} role={error ? 'alert' : undefined}>
          {error || hint}
        </p>
      )}
    </div>
  )
}
