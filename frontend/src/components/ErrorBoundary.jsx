import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#faf7f2',
          padding: '2rem',
        }}
      >
        <div
          style={{
            maxWidth: 480,
            backgroundColor: '#ffffff',
            border: '1.5px solid #d4c9b8',
            borderRadius: 16,
            padding: '2.5rem',
            textAlign: 'center',
            boxShadow: '0 20px 60px -15px rgba(0, 0, 0, 0.12)',
          }}
        >
          <h2
            style={{
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 600,
              fontSize: '1.25rem',
              color: '#1a1a1a',
              marginBottom: '0.75rem',
            }}
          >
            Something went wrong
          </h2>
          <p
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.85rem',
              color: '#7a6f63',
              lineHeight: 1.6,
              marginBottom: '1rem',
            }}
          >
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <p
            style={{
              fontFamily: '"DM Mono", monospace',
              fontSize: '0.75rem',
              color: '#a89880',
              marginBottom: '1.5rem',
            }}
          >
            Check the browser console for details.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              backgroundColor: '#1a1a1a',
              color: '#ffffff',
              fontFamily: '"Space Grotesk", sans-serif',
              fontWeight: 500,
              fontSize: '0.95rem',
              borderRadius: 12,
              padding: '0.75rem 2rem',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Reload App
          </button>
        </div>
      </div>
    )
  }
}
