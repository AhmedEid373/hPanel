import { create } from 'zustand'
import type { MetricsSnapshot } from '../types/metrics'

const HISTORY_SIZE = 60

interface MetricsState {
  snapshot: MetricsSnapshot | null
  history: MetricsSnapshot[]
  isConnected: boolean
  pushSnapshot: (snap: MetricsSnapshot) => void
  setConnected: (v: boolean) => void
}

export const useMetricsStore = create<MetricsState>((set) => ({
  snapshot: null,
  history: [],
  isConnected: false,

  pushSnapshot: (snap) =>
    set((state) => {
      const history = [...state.history, snap].slice(-HISTORY_SIZE)
      return { snapshot: snap, history }
    }),

  setConnected: (isConnected) => set({ isConnected }),
}))
