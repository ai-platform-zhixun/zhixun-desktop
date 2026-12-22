import type { ReactElement } from 'react'

export function WorkbenchIcon({ size = 18 }: { size?: number }): ReactElement {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }}>
    <rect x="3" y="3" width="8" height="8" rx="2" fill="#2879ef" />
    <rect x="13" y="3" width="8" height="5" rx="2" fill="#00b6a5" />
    <rect x="13" y="10" width="8" height="11" rx="2" fill="#00c653" />
    <rect x="3" y="13" width="8" height="8" rx="2" fill="#ff9d00" />
  </svg>
}
