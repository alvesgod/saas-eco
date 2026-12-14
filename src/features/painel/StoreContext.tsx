import { createContext, useContext } from 'react'
import type { MyStore } from './useMyStores'

export const StoreContext = createContext<{ store: MyStore; reload: () => void } | null>(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore fora do painel')
  return ctx
}
