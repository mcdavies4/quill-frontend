import { useState, useEffect, useRef } from 'react'
import { signup, getBalance, getHistory, generate } from './lib/api.js'

const CREDITS_PER_GEN = 10
const TALLY_URL = import.meta.env.VITE_TALLY_TOPUP_URL || 'https://your-tally-api.railway.app/topup/YOUR_APP_ID'

// ── Helpers ────────────────────────────────────────────────────
function getUserId() {
  let id = localStorage.getItem('quill_user_id')
  if (!id) {
    id = 'user_' + Math.random().toString(36).slice(2, 10)
    localStorage.setItem('quill_user_id', id)
  }
  return id
}

// ── Credit Badge ───────────────────────────────────────────────
function CreditBadge({ balance, loading }) {
  const low = balance !== null && balance < 30
  const empty = balance !== null && balance === 0

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8,
      background: empty ? 'rgba(255,68,68,0.08)' : low ? 'rgba(255,204,0,0.08)' : 'var(--accent-dim)',
      border: `1px solid ${empty ? 'rgba(255,68,68,0.2)' : low ? 'rgba(255,204,0,0.2)' : 'var(--accent-border)'}`,
      borderRadius: 20, padding: '6px 14px',
    }}>
      <div style={{
        width: 7, height: 7, borderRadius: '50%',
        background: empty ? 'var(--red)' : low ? 'var(--yellow)' : 'var(--accent)',
        animation: (empty || low) ? 'pulse 1.5s infinite' : 'none',
      }} />
      {loading ? (
        <div className="skeleton" style={{ width: 60, height: 14 }} />
      ) : (
        <span style={{
          fontSize: 13, fontWeight: 700, fontFamily: 'var(--mono)',
          color: empty ? 'var(--red)' : low ? 'var(--yellow)' : 'var(--accent)',
        }}>
          {balance ?? '—'} credits
        </span>
      )}
    </div>
  )
}

// ── Style Selector ─────────────────────────────────────────────
function StyleSelector({ value, onChange }) {
  const styles = [
    { id: 'professional', label: 'Professional' },
    { id: 'casual', label: 'Casual' },
    { id: 'creative', label: 'Creative' },
    { id: 'technical', label: 'Technical' },
  ]
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {styles.map(s => (
        <button key={s.id} onClick={() => onChange(s.id)} style={{
          padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
          border: `1px solid ${value === s.id ? 'var(--accent)' : 'var(--border)'}`,
          background: value === s.id ? 'var(--accent-dim)' : 'transparent',
          color: value === s.id ? 'var(--accent)' : 'var(--text-3)',
          transition: 'all 0.15s',
        }}>
          {s.label}
        </button>
      ))}
    </div>
  )
}

// ── Length Selector ────────────────────────────────────────────
function LengthSelector({ value, onChange }) {
  const lengths = [
    { id: 'short', label: 'Short' },
    { id: 'medium', label: 'Medium' },
    { id: 'long', label: 'Long' },
  ]
  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {lengths.map(l => (
        <button key={l.id} onClick={() => onChange(l.id)} style={{
          padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600,
          border: `1px solid ${value === l.id ? 'var(--accent)' : 'var(--border)'}`,
          background: value === l.id ? 'var(--accent-dim)' : 'transparent',
          color: value === l.id ? 'var(--accent)' : 'var(--text-3)',
          transition: 'all 0.15s',
        }}>
          {l.label}
        </button>
      ))}
    </div>
  )
}

// ── History Drawer ─────────────────────────────────────────────
function HistoryDrawer({ userId, open, onClose }) {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    getHistory(userId)
      .then(r => setEntries(r.entries || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [open, userId])

  const eventColor = { add: 'var(--accent)', deduct: 'var(--red)', refund: 'var(--yellow)', adjustment: 'var(--text-3)' }
  const eventSymbol = { add: '+', deduct: '-', refund: '↩', adjustment: '~' }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100,
      background: 'rgba(0,0,0,0.7)',
      display: open ? 'flex' : 'none',
      justifyContent: 'flex-end',
    }} onClick={onClose}>
      <div style={{
        width: 360, height: '100%', background: 'var(--bg-2)',
        borderLeft: '1px solid var(--border)',
        padding: 28, overflowY: 'auto',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>Credit history</div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-3)', fontSize: 20, lineHeight: 1 }}>×</button>
        </div>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[...Array(5)].map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 56, borderRadius: 8 }} />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div style={{ color: 'var(--text-3)', fontSize: 13, fontFamily: 'var(--mono)', textAlign: 'center', marginTop: 40 }}>
            No transactions yet
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {entries.map(e => (
              <div key={e.id} style={{
                background: 'var(--bg-3)', border: '1px solid var(--border)',
                borderRadius: 8, padding: '12px 14px',
                display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
              }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 3 }}>
                    {e.description || e.event_type}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
                    {new Date(e.created_at).toLocaleDateString()}
                    {e.expires_at && new Date(e.expires_at) > new Date() && (
                      <span style={{ color: 'var(--yellow)', marginLeft: 8 }}>
                        exp {new Date(e.expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{
                  fontSize: 14, fontWeight: 700, fontFamily: 'var(--mono)',
                  color: eventColor[e.event_type] || 'var(--text)',
                }}>
                  {eventSymbol[e.event_type]}{e.amount}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tally badge */}
        <div style={{ marginTop: 32, textAlign: 'center' }}>
          <a href="https://tally-landing-ochre.vercel.app" target="_blank" rel="noreferrer" style={{
            fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--mono)',
            textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            <span style={{ color: 'var(--accent)' }}>⬡</span> Credits by Tally
          </a>
        </div>
      </div>
    </div>
  )
}

// ── Low Balance Banner ─────────────────────────────────────────
function LowBalanceBanner({ balance, onTopUp }) {
  if (balance === null || balance > 20) return null
  return (
    <div style={{
      background: balance === 0 ? 'rgba(255,68,68,0.08)' : 'rgba(255,204,0,0.06)',
      border: `1px solid ${balance === 0 ? 'rgba(255,68,68,0.2)' : 'rgba(255,204,0,0.2)'}`,
      borderRadius: 'var(--radius)', padding: '12px 16px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      marginBottom: 20,
    }}>
      <div style={{ fontSize: 13, color: balance === 0 ? 'var(--red)' : 'var(--yellow)' }}>
        {balance === 0
          ? "You're out of credits — top up to keep writing"
          : `Only ${balance} credits left — each generation costs ${CREDITS_PER_GEN}`}
      </div>
      <button onClick={onTopUp} style={{
        background: balance === 0 ? 'var(--red)' : 'var(--yellow)',
        color: '#000', border: 'none', borderRadius: 6,
        padding: '7px 14px', fontSize: 12, fontWeight: 700,
        flexShrink: 0, marginLeft: 12,
      }}>
        Top up →
      </button>
    </div>
  )
}

// ── Output Card ────────────────────────────────────────────────
function OutputCard({ text, creditsUsed, balanceAfter, onCopy, copied }) {
  return (
    <div className="fade-in" style={{
      background: 'var(--bg-2)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg)', overflow: 'hidden',
    }}>
      <div style={{
        padding: '14px 20px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)' }} />
          <span style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
            Generated · {creditsUsed} credits used · {balanceAfter} remaining
          </span>
        </div>
        <button onClick={onCopy} style={{
          background: copied ? 'var(--accent-dim)' : 'transparent',
          border: `1px solid ${copied ? 'var(--accent-border)' : 'var(--border)'}`,
          borderRadius: 6, padding: '5px 12px', fontSize: 11,
          color: copied ? 'var(--accent)' : 'var(--text-3)',
          fontFamily: 'var(--mono)', transition: 'all 0.15s',
        }}>
          {copied ? '✓ copied' : 'copy'}
        </button>
      </div>
      <div style={{
        padding: '24px', fontSize: 15, lineHeight: 1.8,
        color: 'var(--text)', whiteSpace: 'pre-wrap',
      }}>
        {text}
      </div>
    </div>
  )
}

// ── Main App ───────────────────────────────────────────────────
export default function App() {
  const userId = getUserId()

  const [balance, setBalance] = useState(null)
  const [balanceLoading, setBalanceLoading] = useState(true)
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState('professional')
  const [length, setLength] = useState('medium')
  const [generating, setGenerating] = useState(false)
  const [outputs, setOutputs] = useState([])
  const [error, setError] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [copied, setCopied] = useState(null)
  const [initialised, setInitialised] = useState(false)
  const textareaRef = useRef(null)

  const topupUrl = `${TALLY_URL}?user_id=${userId}`

  // Initialise — signup + fetch balance
  useEffect(() => {
    const init = async () => {
      try {
        const alreadySignedUp = localStorage.getItem('quill_signed_up')
        if (!alreadySignedUp) {
          await signup(userId)
          localStorage.setItem('quill_signed_up', '1')
        }
        const bal = await getBalance(userId)
        setBalance(bal.balance)
      } catch (err) {
        console.error('Init error:', err)
      } finally {
        setBalanceLoading(false)
        setInitialised(true)
      }
    }
    init()
  }, [userId])

  const handleGenerate = async () => {
    if (!prompt.trim() || generating || balance === 0) return
    setGenerating(true)
    setError(null)

    try {
      const result = await generate(userId, prompt.trim(), style, length)
      setOutputs(prev => [{ id: Date.now(), text: result.text, creditsUsed: result.credits_used, balanceAfter: result.balance_after }, ...prev])
      setBalance(result.balance_after)
    } catch (err) {
      if (err.status === 402) {
        setBalance(err.data?.balance ?? 0)
        setError(`Not enough credits. You need ${CREDITS_PER_GEN} credits to generate.`)
      } else {
        setError(err.message || 'Something went wrong. Please try again.')
      }
    } finally {
      setGenerating(false)
    }
  }

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') handleGenerate()
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid var(--border)',
        padding: '0 32px',
        height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        position: 'sticky', top: 0, background: 'rgba(8,8,8,0.95)',
        backdropFilter: 'blur(12px)', zIndex: 50,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontWeight: 800, fontSize: 20, letterSpacing: '-0.5px' }}>
            quill<span style={{ color: 'var(--accent)' }}>.</span>
          </div>
          <div style={{
            fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--mono)',
            background: 'var(--bg-3)', border: '1px solid var(--border)',
            padding: '3px 8px', borderRadius: 4,
          }}>
            powered by claude
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CreditBadge balance={balance} loading={balanceLoading} />
          <button onClick={() => setHistoryOpen(true)} style={{
            background: 'none', border: '1px solid var(--border)',
            borderRadius: 6, padding: '6px 12px', color: 'var(--text-3)',
            fontSize: 12, fontFamily: 'var(--mono)', transition: 'all 0.15s',
          }}
            onMouseEnter={e => { e.target.style.borderColor = 'var(--border-light)'; e.target.style.color = 'var(--text)' }}
            onMouseLeave={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.color = 'var(--text-3)' }}
          >
            history
          </button>
          <a href={topupUrl} target="_blank" rel="noreferrer" style={{
            background: 'var(--accent)', color: '#000',
            borderRadius: 6, padding: '7px 14px', fontSize: 12, fontWeight: 700,
            textDecoration: 'none', transition: 'opacity 0.15s',
          }}>
            Buy credits
          </a>
        </div>
      </header>

      {/* Main */}
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '40px 24px' }}>

        {/* Hero text */}
        <div style={{ marginBottom: 40, textAlign: 'center' }}>
          <h1 style={{ fontSize: 42, fontWeight: 800, letterSpacing: '-1.5px', marginBottom: 10, lineHeight: 1.1 }}>
            Write better,<br /><span style={{ color: 'var(--accent)' }}>instantly.</span>
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.6 }}>
            AI-powered writing for any style or length.<br />
            {CREDITS_PER_GEN} credits per generation · 100 free credits on signup
          </p>
        </div>

        {/* Low balance banner */}
        <LowBalanceBanner balance={balance} onTopUp={() => window.open(topupUrl, '_blank')} />

        {/* Input card */}
        <div style={{
          background: 'var(--bg-2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: 24,
        }}>
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="What do you want to write about? Be as specific or as vague as you like..."
            rows={5}
            style={{
              width: '100%', padding: '20px 24px',
              background: 'transparent', border: 'none', outline: 'none',
              color: 'var(--text)', fontSize: 15, lineHeight: 1.7,
            }}
          />

          <div style={{
            padding: '14px 20px', borderTop: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: 12,
          }}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <StyleSelector value={style} onChange={setStyle} />
              <div style={{ width: 1, height: 20, background: 'var(--border)' }} />
              <LengthSelector value={length} onChange={setLength} />
            </div>

            <button
              onClick={handleGenerate}
              disabled={generating || !prompt.trim() || balance === 0}
              style={{
                background: generating || !prompt.trim() || balance === 0 ? 'var(--bg-4)' : 'var(--accent)',
                color: generating || !prompt.trim() || balance === 0 ? 'var(--text-3)' : '#000',
                border: 'none', borderRadius: 6, padding: '10px 22px',
                fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8,
                transition: 'all 0.15s', flexShrink: 0,
              }}
            >
              {generating ? (
                <><div className="spinner" style={{ width: 14, height: 14, borderTopColor: 'var(--accent)' }} /> Generating...</>
              ) : (
                <>Generate <span style={{ opacity: 0.6, fontFamily: 'var(--mono)', fontSize: 11 }}>⌘↵</span></>
              )}
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            background: 'rgba(255,68,68,0.06)', border: '1px solid rgba(255,68,68,0.2)',
            borderRadius: 'var(--radius)', padding: '12px 16px', marginBottom: 20,
            fontSize: 13, color: 'var(--red)', display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            {error}
            <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'var(--red)', fontSize: 16, lineHeight: 1 }}>×</button>
          </div>
        )}

        {/* Outputs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {outputs.map(out => (
            <OutputCard
              key={out.id}
              text={out.text}
              creditsUsed={out.creditsUsed}
              balanceAfter={out.balanceAfter}
              onCopy={() => handleCopy(out.id, out.text)}
              copied={copied === out.id}
            />
          ))}
        </div>

        {/* Empty state */}
        {initialised && outputs.length === 0 && !generating && (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>✦</div>
            <div style={{ fontSize: 14, color: 'var(--text-3)', lineHeight: 1.6 }}>
              Your generations will appear here.<br />
              <span style={{ color: 'var(--text-2)' }}>Start by typing a prompt above.</span>
            </div>
          </div>
        )}

        {/* Tally attribution */}
        <div style={{
          marginTop: 60, paddingTop: 24, borderTop: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          <span style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
            Credits powered by
          </span>
          <a href="https://tally-landing-ochre.vercel.app" target="_blank" rel="noreferrer" style={{
            fontSize: 12, fontWeight: 700, color: 'var(--accent)',
            textDecoration: 'none', fontFamily: 'var(--mono)',
          }}>
            Tally
          </a>
          <span style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
            · <a href="https://tally-landing-ochre.vercel.app/docs.html" target="_blank" rel="noreferrer" style={{ color: 'var(--text-3)', textDecoration: 'none' }}>Build something like this →</a>
          </span>
        </div>
      </main>

      <HistoryDrawer userId={userId} open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </div>
  )
}
