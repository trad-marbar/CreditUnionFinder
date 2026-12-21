export const PAGE_SIZE = 9
export const SEARCH_MAX_LENGTH = 80
export const MAX_PAGE = 10000
export const REQUEST_TIMEOUT_MS = 10000
export const SEARCH_DEBOUNCE_MS = 300

export type AssetTier = 'all' | 'under-100m' | '100m-500m' | '500m-1b' | 'over-1b'

export interface DirectoryFilters {
  search: string
  state: string
  assets: AssetTier
}

export interface DirectoryState extends DirectoryFilters {
  page: number
}

export interface StateCatalogEntry {
  code: string
  name: string
}

export interface AssetTierOption {
  value: AssetTier
  label: string
  minAssets?: number
  maxAssets?: number
}

export const US_STATES: ReadonlyArray<StateCatalogEntry> = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'PR', name: 'Puerto Rico' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
]

const STATE_NAMES = new Map(US_STATES.map((state) => [state.code, state.name]))

export const ASSET_TIERS: ReadonlyArray<AssetTierOption> = [
  { value: 'all', label: 'All asset sizes' },
  { value: 'under-100m', label: 'Under $100M', maxAssets: 99_999_999 },
  { value: '100m-500m', label: '$100M–$500M', minAssets: 100_000_000, maxAssets: 499_999_999 },
  { value: '500m-1b', label: '$500M–$1B', minAssets: 500_000_000, maxAssets: 999_999_999 },
  { value: 'over-1b', label: '$1B+', minAssets: 1_000_000_000 },
]

export const DEFAULT_STATE: DirectoryState = {
  search: '',
  state: '',
  assets: 'all',
  page: 1,
}

export function stateName(code: string): string | undefined {
  return STATE_NAMES.get(code)
}

export function isKnownState(code: string): boolean {
  return STATE_NAMES.has(code)
}

export function isAssetTier(value: string): value is AssetTier {
  return ASSET_TIERS.some((tier) => tier.value === value)
}
