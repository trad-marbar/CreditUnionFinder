import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>
type BrandMarkProps = { tone?: 'dark' | 'light' }

function iconBase(props: IconProps) {
  return {
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: 'false' as const,
    ...props,
  }
}

export function BrandMark({ tone = 'dark' }: BrandMarkProps) {
  return (
    <svg
      className={`brand-mark brand-mark--${tone}`}
      viewBox="0 0 44 44"
      aria-hidden="true"
      focusable="false"
    >
      <circle className="brand-mark__left" cx="17" cy="22" r="13" />
      <circle className="brand-mark__right" cx="27" cy="22" r="13" />
    </svg>
  )
}

export function SearchIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  )
}

export function MapPinIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="M20 10c0 5.2-8 11-8 11S4 15.2 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  )
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="m14 6-6 6 6 6" />
    </svg>
  )
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="m10 6 6 6-6 6" />
    </svg>
  )
}

export function XIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M6.1 8.2A7.5 7.5 0 0 1 19.4 11M4.6 13A7.5 7.5 0 0 0 17.9 15.8" />
    </svg>
  )
}

export function StarIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path
        d="m12 3.5 2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L12 17.02l-5.3 2.79 1.01-5.9-4.29-4.18 5.93-.86L12 3.5Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}

export function AlertIcon(props: IconProps) {
  return (
    <svg {...iconBase(props)}>
      <path d="M12 8v5M12 16.5v.1" />
      <circle cx="12" cy="12" r="9" />
    </svg>
  )
}
