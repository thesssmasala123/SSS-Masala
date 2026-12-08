import { Star } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { trackEvent } from '../../services/analyticsService';
import {
  computeRatingStats,
  loadProductRatings,
  saveProductRating,
  type ProductRatingEntry,
} from '../../services/ratingStorage';
import { Button } from '../ui/Button';
import styles from './ProductRating.module.css';

interface ProductRatingProps {
  productId: string;
  productName: string;
  className?: string;
}

const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

const STAR_VALUES: ReadonlyArray<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

export function ProductRating({ productId, productName, className }: ProductRatingProps) {
  const { user } = useAuth();
  const nameId = useId();
  const commentId = useId();

  const [entries, setEntries] = useState<ProductRatingEntry[]>(() =>
    loadProductRatings(productId),
  );
  const [selectedStars, setSelectedStars] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [hoveredStars, setHoveredStars] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [reviewerName, setReviewerName] = useState(() => user?.fullName ?? '');
  const [comment, setComment] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const stats = useMemo(() => computeRatingStats(entries), [entries]);
  const displayStars = hoveredStars || selectedStars;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedStars === 0) {
      setSuccessMsg('');
      setErrorMsg('Please select 1 to 5 stars before submitting.');
      return;
    }

    const updated = saveProductRating(productId, {
      rating: selectedStars,
      reviewerName,
      comment,
    });
    setEntries(updated);
    trackEvent('product_rating', { productId, rating: selectedStars });
    setErrorMsg('');
    setSuccessMsg(`Thank you! Your ${selectedStars}-star rating for ${productName} was saved.`);
    setSelectedStars(0);
    setComment('');
  };

  return (
    <section
      className={`${styles.card} ${className ?? ''}`}
      aria-labelledby="rate-product-heading"
    >
      <div className={styles.headerRow}>
        <h2 id="rate-product-heading" className={styles.heading}>
          Customer Rating
        </h2>
        {stats.total > 0 ? (
          <span className={`${styles.summaryBadge} tabular-nums`}>
            <Star size={14} fill="currentColor" aria-hidden="true" />
            {stats.average} / 5 ({stats.total} {stats.total === 1 ? 'rating' : 'ratings'})
          </span>
        ) : (
          <span className={styles.emptyBadge}>Be the first to rate</span>
        )}
      </div>

      {stats.total > 0 && (
        <div className={styles.breakdown} aria-label="Rating summary breakdown">
          {[...STAR_VALUES].reverse().map((star) => {
            const count = stats.counts[star];
            const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div key={star} className={styles.barRow}>
                <span className="tabular-nums">{star} ★</span>
                <div className={styles.barTrack}>
                  <div className={styles.barFill} style={{ width: `${pct}%` }} />
                </div>
                <span className="tabular-nums">{count}</span>
              </div>
            );
          })}
        </div>
      )}

      <form className={styles.form} onSubmit={handleSubmit}>
        <div className={styles.starsRow}>
          <div
            className={styles.starsGroup}
            role="group"
            aria-label={`Rate ${productName} out of 5 stars`}
            onMouseLeave={() => setHoveredStars(0)}
          >
            {STAR_VALUES.map((star) => {
              const filled = star <= displayStars;
              return (
                <button
                  key={star}
                  type="button"
                  className={`${styles.starBtn} ${filled ? styles.starFilled : ''}`}
                  aria-label={`Rate ${star} out of 5 stars`}
                  aria-pressed={selectedStars === star}
                  onMouseEnter={() => setHoveredStars(star)}
                  onClick={() => {
                    setSelectedStars(star);
                    setErrorMsg('');
                  }}
                >
                  <Star size={17} fill={filled ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <span className={styles.ratingText}>
            {displayStars !== 0 ? `${displayStars}/5 • ${RATING_LABELS[displayStars]}` : 'Tap a star to rate'}
          </span>
        </div>

        <div>
          <label htmlFor={nameId} className="sr-only">
            Your name (optional)
          </label>
          <input
            id={nameId}
            type="text"
            value={reviewerName}
            onChange={(e) => setReviewerName(e.target.value)}
            placeholder="Your name (optional)"
            className={styles.input}
            maxLength={60}
          />
        </div>

        <div>
          <label htmlFor={commentId} className="sr-only">
            Your review (optional)
          </label>
          <textarea
            id={commentId}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your feedback on freshness, aroma, or flavour (optional)..."
            className={styles.textarea}
            rows={2}
            maxLength={300}
          />
        </div>

        <div className={styles.submitRow}>
          <Button type="submit" size="sm">
            Submit Rating
          </Button>
          {errorMsg && (
            <span className={styles.errorMsg} role="alert">
              {errorMsg}
            </span>
          )}
          {successMsg && (
            <span className={styles.successMsg} role="status">
              {successMsg}
            </span>
          )}
        </div>
      </form>

      {entries.length > 0 && (
        <div className={styles.reviewsList}>
          <h3 className={styles.reviewsHeading}>Recent Customer Ratings</h3>
          {entries.slice(0, 3).map((entry) => (
            <article key={entry.id} className={styles.reviewItem}>
              <div className={styles.reviewMeta}>
                <span className={styles.reviewerName}>{entry.reviewerName}</span>
                <span
                  className={styles.reviewStars}
                  aria-label={`${entry.rating} out of 5 stars`}
                >
                  {STAR_VALUES.map((star) => (
                    <Star
                      key={star}
                      size={13}
                      fill={star <= entry.rating ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  ))}
                </span>
              </div>
              {entry.comment && <p className={styles.reviewComment}>{entry.comment}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
