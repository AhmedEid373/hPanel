import { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { useAuthStore } from '../store/authStore'
import { TerminalIcon, Wifi, WifiOff, RefreshCw } from 'lucide-react'
import '@xterm/xterm/css/xterm.css'

export function TerminalPage() {
  const containerRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)

  function connect() {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const token = useAuthStore.getState().accessToken
    if (!token) {
      termRef.current?.write('\r\n\x1b[33m[Token bulunamadı — sayfayı yenileyin]\x1b[0m\r\n')
      setConnecting(false)
      return
    }

    setConnecting(true)
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${proto}//${window.location.host}/api/terminal/ws?token=${token}`

    const ws = new WebSocket(url)
    ws.binaryType = 'arraybuffer'
    wsRef.current = ws

    ws.onopen = () => {
      setConnected(true)
      setConnecting(false)
      // Send initial resize
      if (termRef.current) {
        const { cols, rows } = termRef.current
        ws.send(`resize:${cols}:${rows}`)
      }
    }

    ws.onmessage = (ev) => {
      if (!termRef.current) return
      if (ev.data instanceof ArrayBuffer) {
        termRef.current.write(new Uint8Array(ev.data))
      } else {
        termRef.current.write(ev.data)
      }
    }

    ws.onclose = () => {
      setConnected(false)
      setConnecting(false)
      termRef.current?.write('\r\n\x1b[31m[Bağlantı kesildi]\x1b[0m\r\n')
    }

    ws.onerror = () => {
      setConnected(false)
      setConnecting(false)
    }
  }

  useEffect(() => {
    if (!containerRef.current) return

    const term = new Terminal({
      theme: {
        background: '#080d1a',
        foreground: '#cbd5e1',
        cursor: '#06b6d4',
        cursorAccent: '#080d1a',
        selectionBackground: '#06b6d433',
        black: '#0a0f1e',
        red: '#f87171',
        green: '#34d399',
        yellow: '#fbbf24',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#06b6d4',
        white: '#e2e8f0',
        brightBlack: '#1e293b',
        brightRed: '#fb923c',
        brightGreen: '#4ade80',
        brightYellow: '#facc15',
        brightBlue: '#818cf8',
        brightMagenta: '#e879f9',
        brightCyan: '#22d3ee',
        brightWhite: '#f8fafc',
      },
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      allowProposedApi: true,
    })

    const fitAddon = new FitAddon()
    const webLinksAddon = new WebLinksAddon()
    term.loadAddon(fitAddon)
    term.loadAddon(webLinksAddon)
    term.open(containerRef.current)
    fitAddon.fit()

    termRef.current = term
    fitRef.current = fitAddon

    term.onData((data) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(data)
      }
    })

    term.onResize(({ cols, rows }) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(`resize:${cols}:${rows}`)
      }
    })

    const ro = new ResizeObserver(() => {
      try { fitAddon.fit() } catch {}
    })
    if (containerRef.current) ro.observe(containerRef.current)

    // Auto-connect
    connect()

    return () => {
      ro.disconnect()
      wsRef.current?.close()
      term.dispose()
    }
  }, [])

  function reconnect() {
    wsRef.current?.close()
    termRef.current?.clear()
    termRef.current?.write('\x1b[33m[Yeniden bağlanıyor...]\x1b[0m\r\n')
    setTimeout(connect, 300)
  }

  return (
    <div className="flex flex-col h-full bg-[#080d1a]">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-2.5 bg-surface-800/80 border-b border-surface-600/40 flex-shrink-0">
        <TerminalIcon size={14} className="text-cyber-400" />
        <span className="text-xs font-mono text-slate-400 flex-1">root@vds ~ bash</span>
        <div className="flex items-center gap-2">
          {connected ? (
            <span className="flex items-center gap-1.5 text-emerald-400 text-xs font-mono">
              <Wifi size={11} /><span className="hidden sm:inline">BAĞLI</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-red-400 text-xs font-mono">
              <WifiOff size={11} /><span className="hidden sm:inline">BAĞLI DEĞİL</span>
            </span>
          )}
          <button
            onClick={reconnect}
            disabled={connecting}
            className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors"
          >
            <RefreshCw size={12} className={connecting ? 'animate-spin' : ''} />
          </button>
        </div>
        {/* Decorative dots */}
        <div className="flex gap-1.5 ml-1">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
        </div>
      </div>

      {/* Terminal container */}
      <div
        ref={containerRef}
        className="flex-1 overflow-hidden"
        style={{ padding: '8px 4px 4px 8px' }}
        onClick={() => termRef.current?.focus()}
      />
    </div>
  )
}
