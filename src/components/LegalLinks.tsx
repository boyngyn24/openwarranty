import { Link } from 'react-router-dom'
import { useT } from '@/i18n'
import { SECURITY_URL, SOURCE_URL } from '@/docs/legal'

/** About, privacy, terms and the project links. Shown at the foot of public pages and the workspace. */
export default function LegalLinks({ className = '' }: { className?: string }) {
  const { t } = useT()
  const link = 'rounded px-1 py-1 hover:text-ink hover:underline'
  return (
    <nav aria-label={t('legalNav')} className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-mute ${className}`}>
      <Link to="/about" className={link}>
        {t('legalAbout')}
      </Link>
      <Link to="/privacy" className={link}>
        {t('legalPrivacy')}
      </Link>
      <Link to="/terms" className={link}>
        {t('legalTerms')}
      </Link>
      <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className={link}>
        {t('legalSource')}
      </a>
      <a href={SECURITY_URL} target="_blank" rel="noopener noreferrer" className={link}>
        {t('legalSecurity')}
      </a>
    </nav>
  )
}
