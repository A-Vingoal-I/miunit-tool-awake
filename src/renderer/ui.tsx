import { clsx, type ClassValue } from 'clsx'
import type { ComponentProps } from 'react'
import { twMerge } from 'tailwind-merge'

export const cn = (...values: ClassValue[]) => twMerge(clsx(values))

const variants = {
  primary: 'min-h-8 bg-accent px-3 text-white hover:brightness-110 dark:text-[#061a2e]',
  outline: 'min-h-8 border border-border bg-popover px-3 hover:bg-muted',
  ghost: 'hover:bg-muted hover:text-foreground',
  link: 'px-1 text-accent-strong underline-offset-4 hover:underline',
}
export function Button({
  variant = 'ghost',
  className,
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof variants }) {
  return (
    <button
      type="button"
      className={cn(
        'no-drag inline-flex items-center justify-center gap-1.5 rounded-md text-[0.8rem] font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-50 [&_svg]:size-3.5 [&_svg]:shrink-0',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}
