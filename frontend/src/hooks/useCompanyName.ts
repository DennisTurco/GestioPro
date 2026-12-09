import { useEffect, useState } from 'react'
import { SettingsAPI } from '../services/api'

const DEFAULT_NAME = 'GestioPro'

// Shared across components: Sidebar and Login mount often, but the name changes rarely,
// so one request per page load is enough.
let cached: Promise<string> | null = null

function loadCompanyName(): Promise<string> {
  cached ??= SettingsAPI.getCompanyName()
    .then(name => name?.trim() || DEFAULT_NAME)
    .catch(() => {
      cached = null // retry on next mount
      return DEFAULT_NAME
    })
  return cached
}

/** Call after saving the CompanyName setting so the next load picks up the new value. */
export function invalidateCompanyName() {
  cached = null
}

/** Configured company name, or "GestioPro" if not set. */
export function useCompanyName(): string {
  const [name, setName] = useState(DEFAULT_NAME)

  useEffect(() => {
    let active = true
    loadCompanyName().then(n => { if (active) setName(n) })
    return () => { active = false }
  }, [])

  return name
}
