import type { CreditUnion } from '../api/directory'
import {
  formatCompactCount,
  formatCompactUsd,
  formatLanguages,
  formatRating,
  formatRatingsCount,
} from '../domain/formatters'
import { MapPinIcon, StarIcon } from './icons'

interface CreditUnionCardProps {
  creditUnion: CreditUnion
  ordinal: number
}

export function CreditUnionCard({ creditUnion, ordinal }: CreditUnionCardProps) {
  const sequence = String(ordinal).padStart(2, '0')
  const ratingLabel = `Rated ${formatRating(creditUnion.avgRating)} out of 5 from ${formatRatingsCount(creditUnion.ratingsCount)}`

  return (
    <article className="cu-card">
      <div className="cu-card__top">
        <span className="cu-card__ordinal">No. {sequence}</span>
        <span className="cu-card__state" aria-hidden="true">
          {creditUnion.state}
        </span>
      </div>

      <p className="cu-card__membership">
        <span className="cu-card__membership-dot" aria-hidden="true" />
        {creditUnion.membershipField} membership
      </p>

      <h3 className="cu-card__name">{creditUnion.name}</h3>

      <p className="cu-card__location">
        <MapPinIcon width="17" height="17" />
        <span>
          {creditUnion.city}, {creditUnion.state}
        </span>
      </p>

      <dl className="cu-card__stats">
        <div className="cu-card__stat">
          <dt>Total assets</dt>
          <dd>{formatCompactUsd(creditUnion.totalAssets)}</dd>
        </div>
        <div className="cu-card__stat">
          <dt>Members</dt>
          <dd>{formatCompactCount(creditUnion.members)}</dd>
        </div>
        <div className="cu-card__stat cu-card__stat--rating">
          <dt>Member rating</dt>
          <dd>
            <span aria-hidden="true">{formatRating(creditUnion.avgRating)}</span>
            <StarIcon className="cu-card__star" width="15" height="15" />
            <span className="sr-only">{ratingLabel}</span>
          </dd>
          <p className="cu-card__rating-count" aria-hidden="true">
            {formatRatingsCount(creditUnion.ratingsCount)}
          </p>
        </div>
      </dl>

      <div className="cu-card__footer">
        <span className="cu-card__languages-label">Languages</span>
        <span className="cu-card__languages">{formatLanguages(creditUnion.languages)}</span>
      </div>
    </article>
  )
}
