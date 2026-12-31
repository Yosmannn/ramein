import { Component } from 'react'
import { t } from './i18n.js'
import { reportError } from './monitoring.js'

// Menahan kesalahan supaya satu bagian yang gagal tidak membuat seluruh aplikasi jadi layar putih
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    reportError(error, this.props.area)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="load-failed" role="alert">
        <p>{this.props.message || t('Something went wrong. Your saved data is safe.')}</p>
        <button type="button" onClick={() => window.location.reload()}>{t('Reload')}</button>
      </div>
    )
  }
}
