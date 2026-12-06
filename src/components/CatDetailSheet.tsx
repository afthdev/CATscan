import React, { useState } from 'react';
import { Download, Heart, MapPin, Pencil, Check, Trash2, X } from 'lucide-react';
import type { CapturedCat, CatLibraryFolder } from '../types/cat';
import { downloadCatPolaroidCard } from '../utils/shareCardGenerator';
import { MatchConfidenceExplainer } from './MatchConfidenceExplainer';

interface CatDetailSheetProps {
  cat: CapturedCat;
  libraries: CatLibraryFolder[];
  onClose: () => void;
  onUpdate: (
    catId: string,
    patch: Partial<Pick<CapturedCat, 'nickname' | 'libraryId' | 'locationLabel' | 'notes' | 'isFavorite'>>,
  ) => Promise<void>;
  onDelete: (catId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export const CatDetailSheet: React.FC<CatDetailSheetProps> = ({
  cat,
  libraries,
  onClose,
  onUpdate,
  onDelete,
  onNotify,
}) => {
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState(cat.nickname);
  const [libraryId, setLibraryId] = useState(cat.libraryId);
  const [locationLabel, setLocationLabel] = useState(cat.locationLabel);
  const [notes, setNotes] = useState(cat.notes);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const formattedDate = new Date(cat.capturedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const handleSaveEdits = async () => {
    await onUpdate(cat.id, {
      nickname,
      libraryId,
      locationLabel,
      notes,
    });
    setEditing(false);
    onNotify('Updated cat details!');
  };

  const handleShareCard = async () => {
    try {
      await downloadCatPolaroidCard(cat);
      onNotify('Downloaded Polaroid Cat Card!');
    } catch {
      onNotify('Could not generate cat card right now.');
    }
  };

  const handleDeleteConfirm = async () => {
    await onDelete(cat.id);
    onClose();
  };

  const pm = cat.analysis.primaryMatch;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={cat.nickname}>
      <div className="detail-sheet">
        <div className="sheet-topbar">
          <button
            type="button"
            className={`fav-pill-btn ${cat.isFavorite ? 'is-fav' : ''}`}
            onClick={() => onUpdate(cat.id, { isFavorite: !cat.isFavorite })}
            aria-label={cat.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart size={17} fill={cat.isFavorite ? 'currentColor' : 'none'} />
            <span>{cat.isFavorite ? 'Loved' : 'Favorite'}</span>
          </button>

          <button type="button" className="sheet-close-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="detail-photo-wrap">
          <img src={cat.photoDataUrl} alt={cat.nickname} className="detail-photo" />
        </div>

        {!editing ? (
          <div className="detail-body">
            <MatchConfidenceExplainer
              categoryLabel={pm.name}
              categoryTone={pm.tone}
              confidence={pm.confidence}
            />

            <div className="detail-title-row">
              <h2 className="detail-cat-name">{cat.nickname}</h2>
              <button
                type="button"
                className="icon-subtle-btn"
                onClick={() => setEditing(true)}
                aria-label="Edit cat details"
              >
                <Pencil size={16} />
              </button>
            </div>

            <p className="detail-submeta">
              {(cat.locationLabel || cat.spotTag) && (
                <>
                  <MapPin size={14} className="inline-pin" />{' '}
                  {[cat.spotTag, cat.locationLabel].filter(Boolean).join(' · ')}
                  {'  •  '}
                </>
              )}
              Spotted {formattedDate}
            </p>

            {cat.notes && <blockquote className="cat-memory-note">“{cat.notes}”</blockquote>}

            <div className="temperament-row">
              {pm.temperament.map((t) => (
                <span key={t} className="trait-tag">
                  {t}
                </span>
              ))}
            </div>

            <p className="result-desc">{pm.description}</p>

            {pm.funFact && (
              <div className="fun-fact-box">
                <strong>Purr Fact:</strong> {pm.funFact}
              </div>
            )}

            <div className="detail-footer-actions">
              <button type="button" className="secondary-pill-btn" onClick={handleShareCard}>
                <Download size={17} />
                <span>Save Cat Card</span>
              </button>

              {!confirmingDelete ? (
                <button
                  type="button"
                  className="danger-ghost-btn"
                  onClick={() => setConfirmingDelete(true)}
                >
                  <Trash2 size={17} />
                  <span>Remove</span>
                </button>
              ) : (
                <div className="confirm-delete-inline">
                  <button type="button" className="danger-solid-btn" onClick={handleDeleteConfirm}>
                    Confirm Remove
                  </button>
                  <button
                    type="button"
                    className="secondary-pill-btn"
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="detail-body">
            <h3 className="form-section-title">Edit Cat Profile</h3>
            <div className="field-group">
              <label htmlFor="edit-cat-name">Nickname</label>
              <input
                id="edit-cat-name"
                type="text"
                maxLength={36}
                className="clean-input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="edit-cat-library">Library Collection</label>
              <select
                id="edit-cat-library"
                className="clean-input"
                value={libraryId}
                onChange={(e) => setLibraryId(e.target.value)}
              >
                <option value="all">All Cats</option>
                {libraries.map((lib) => (
                  <option key={lib.id} value={lib.id}>
                    {lib.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="edit-cat-place">Where Spotted</label>
              <input
                id="edit-cat-place"
                type="text"
                maxLength={60}
                className="clean-input"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="edit-cat-notes">Memory Note</label>
              <input
                id="edit-cat-notes"
                type="text"
                maxLength={280}
                className="clean-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="inline-actions">
              <button type="button" className="primary-pill-btn" onClick={handleSaveEdits}>
                <Check size={17} />
                <span>Save Changes</span>
              </button>
              <button
                type="button"
                className="secondary-pill-btn"
                onClick={() => setEditing(false)}
              >
                <span>Cancel</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
