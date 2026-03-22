import { useEffect, useRef } from 'react'
import { useAuthStore } from '../store/authStore'
import { useMetricsStore } from '../store/metricsStore'
import type { WSMessage } from '../types/metrics'

export function useMetricsSocket() {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pushSnapshot = useMetricsStore((s) => s.pushSnapshot)
  const setConnected = useMetricsStore((s) => s.setConnected)

  useEffect(() => {
    let destroyed = false

    function connect() {
      const token = useAuthStore.getState().accessToken
      if (!token || destroyed) return

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/ws?token=${token}`)
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      }

      ws.onmessage = (evt) => {
        try {
          const msg: WSMessage = JSON.parse(evt.data)
          if (msg.type === 'metrics.snapshot') {
            pushSnapshot(msg.payload)
          }
        } catch {}
      }

      ws.onclose = () => {
        setConnected(false)
        if (!destroyed) {
          reconnectTimer.current = setTimeout(connect, 3000)
        }
      }

      ws.onerror = () => {
        ws.close()
      }
    }

    connect()

    return () => {
      destroyed = true
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
      setConnected(false)
    }
  }, [])
}
