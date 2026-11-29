import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useT } from '@/i18n'

function Fallback({ message }: { message: string }) {
  const { t } = useT()
  return (
    <div className="card mx-auto max-w-md p-8 text-center">
      <h1 className="font-display text-xl font-semibold">{t('errorTitle')}</h1>
      <p className="mt-2 text-sm text-ink-soft">{t('errorBody')}</p>
      <p className="mt-3 break-words rounded-xl bg-canvas p-3 font-mono text-xs text-ink-soft">{message}</p>
      <button className="btn-primary mt-5" onClick={() => window.location.reload()}>
        {t('reload')}
      </button>
    </div>
  )
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Render error:', error.message, info.componentStack)
  }

  render() {
    if (this.state.error) return <Fallback message={this.state.error.message} />
    return this.props.children
  }
}
