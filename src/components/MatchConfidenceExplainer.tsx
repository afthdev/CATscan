import React, { useState } from 'react';
import { HelpCircle, ChevronUp } from 'lucide-react';
import type { BadgeTone } from '../types/cat';
import { getMatchConfidenceInfo } from '../utils/matchConfidence';

interface MatchConfidenceExplainerProps {
  categoryLabel: string;
  categoryTone: BadgeTone;
  confidence: number;
}

export const MatchConfidenceExplainer: React.FC<MatchConfidenceExplainerProps> = ({
  categoryLabel,
  categoryTone,
  confidence,
}) => {
  const [expanded, setExpanded] = useState(false);
  const info = getMatchConfidenceInfo(confidence);

  return (
    <div className="match-explainer-wrap">
      <div className="breed-top-row">
        <span className={`tone-pill tone-${categoryTone}`}>{categoryLabel}</span>

        <button
          type="button"
          className={`confidence-pill confidence-${info.tier}`}
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          title="Tap to see how Match % works"
        >
          <span>{info.badgeLabel}</span>
          {expanded ? <ChevronUp size={14} /> : <HelpCircle size={14} />}
        </button>
      </div>

      <div className="match-meter-card">
        <progress
          className={`match-meter match-meter-${info.tier}`}
          value={confidence}
          max={100}
          aria-label={`Visual match confidence ${confidence}%`}
        />
        <div className="match-hint-row">
          <p className="match-short-hint">{info.shortHint}</p>
          <button
            type="button"
            className="how-match-link"
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? 'Hide guide' : 'What does % mean?'}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="match-guide-panel" role="region" aria-label="How Match Percentage Works">
          <p className="match-guide-intro">
            <strong>How Match % works:</strong> CATscan compares your photo’s ear shape, face, fur
            length, and coat pattern against <strong>32 cat breeds &amp; world coat types</strong>{' '}
            so all scores add up to 100%.
          </p>

          <ul className="match-tier-list">
            <li>
              <span className="tier-dot tier-dot-high" />
              <div>
                <strong>75% – 99% (Strong Match):</strong> Clear lighting and unmistakable traits
                for one specific breed or coat type.
              </div>
            </li>
            <li>
              <span className="tier-dot tier-dot-medium" />
              <div>
                <strong>45% – 74% (Likely / Mix):</strong> Common for mixed-breed cats or look-alike
                cousins (like Ragdoll vs. Birman) splitting the score.
              </div>
            </li>
            <li>
              <span className="tier-dot tier-dot-low" />
              <div>
                <strong>Under 45% (Closest Guess):</strong> Unique mix or distant/dim angle — try a
                clearer front photo of the cat’s face &amp; fur!
              </div>
            </li>
          </ul>

          <p className="match-guide-footnote">
            Note: Match % measures <em>visual similarity</em>, not a genetic DNA test (e.g., a
            street cat with dark points &amp; blue eyes can visually match Siamese).
          </p>
        </div>
      )}
    </div>
  );
};
