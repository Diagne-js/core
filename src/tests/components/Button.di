<button class={classes} type={type} disabled={isDisabled}>
  {prefix}{label}{suffix}
</button>

<script>
  const variant = props.variant ?? 'primary'
  const size = props.size ?? 'md'
  const label = props.content ?? props.label ?? props.text ?? 'Button'
  const prefix = props.prefix ?? ''
  const suffix = props.suffix ?? ''
  const type = props.type ?? 'button'
  const isDisabled = !!(props.disabled ?? false)
  const fullWidth = !!(props.fullWidth ?? false)

  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    secondary: 'bg-slate-200 text-slate-900 hover:bg-slate-300 focus:ring-slate-400',
    ghost: 'bg-transparent text-slate-900 border border-slate-300 hover:bg-slate-100 focus:ring-slate-400',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500'
  }

  const sizes = {
    xs: 'px-2.5 py-1.5 text-xs',
    sm: 'px-3 py-2 text-sm',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-base'
  }

  const classes = [
    'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 border border-transparent shadow-sm',
    'focus:outline-none focus:ring-2 focus:ring-offset-2',
    variants[variant] ?? variants.primary,
    sizes[size] ?? sizes.md,
    isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
    fullWidth ? 'w-full' : ''
  ].join(' ')
</script>
