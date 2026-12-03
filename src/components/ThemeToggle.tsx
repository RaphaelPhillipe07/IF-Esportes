import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useTheme } from '@/theme/ThemeProvider'

/**
 * Alterna entre claro e escuro. O estado fica em <html class="dark"> e é
 * persistido em localStorage pelo ThemeProvider.
 */
export function ThemeToggle({
  className,
  tone = 'default',
}: {
  className?: string
  tone?: 'default' | 'light'
}) {
  const { tema, alternar } = useTheme()
  const escuro = tema === 'dark'
  const rotulo = escuro ? 'Ativar modo claro' : 'Ativar modo escuro'

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
        tone === 'light'
          ? 'text-white/70 hover:bg-white/10 hover:text-white'
          : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900',
        className,
      )}
    >
      {escuro ? <Sun className="h-[18px] w-[18px]" aria-hidden /> : <Moon className="h-[18px] w-[18px]" aria-hidden />}
    </button>
  )
}
