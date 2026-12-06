import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Coffee,
  Download,
  FolderPlus,
  Globe,
  Heart,
  Home,
  MapPin,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { BadgeTone, CapturedCat, CatLibraryFolder } from '../types/cat';
import { CatDetailSheet } from './CatDetailSheet';
import { PawPrintIcon, SleepingLibraryCat } from './CatIllustrations';

interface CatLibraryViewProps {
  cats: CapturedCat[];
  libraries: CatLibraryFolder[];
  onCreateLibrary: (input: {
    name: string;
    icon: CatLibraryFolder['icon'];
    tone: BadgeTone;
  }) => Promise<CatLibraryFolder>;
  onDeleteLibrary: (libraryId: string) => Promise<void>;
  onUpdateCat: (
    catId: string,
    patch: Partial<Pick<CapturedCat, 'nickname' | 'libraryId' | 'locationLabel' | 'notes' | 'isFavorite'>>,
  ) => Promise<void>;
  onDeleteCat: (catId: string) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: (jsonText: string) => Promise<void>;
  onGoToScanner: () => void;
  onNotify: (message: string) => void;
}

const FOLDER_ICONS: Array<{ id: CatLibraryFolder['icon']; label: string }> = [
  { id: 'paw', label: 'Paw' },
  { id: 'heart', label: 'Heart' },
  { id: 'globe', label: 'Travel' },
  { id: 'coffee', label: 'Cafe' },
  { id: 'home', label: 'Home' },
  { id: 'sparkles', label: 'Special' },
];

const FOLDER_TONES: Array<{ id: BadgeTone; label: string }> = [
  { id: 'peach', label: 'Apricot' },
  { id: 'sage', label: 'Matcha' },
  { id: 'lavender', label: 'Taro' },
  { id: 'amber', label: 'Honey' },
  { id: 'berry', label: 'Mochi' },
  { id: 'slate', label: 'Blueberry' },
];

function renderFolderIcon(icon: CatLibraryFolder['icon']) {
  switch (icon) {
    case 'heart':
      return <Heart size={14} />;
    case 'globe':
      return <Globe size={14} />;
    case 'coffee':
      return <Coffee size={14} />;
    case 'home':
      return <Home size={14} />;
    case 'sparkles':
      return <Sparkles size={14} />;
    default:
      return <PawPrintIcon size={14} />;
  }
}

export const CatLibraryView: React.FC<CatLibraryViewProps> = ({
  cats,
  libraries,
  onCreateLibrary,
  onDeleteLibrary,
  onUpdateCat,
  onDeleteCat,
  onExportBackup,
  onImportBackup,
  onGoToScanner,
  onNotify,
}) => {
  const [activeFilter, setActiveFilter] = useState<string>('all'); // 'all' | 'favorites' | libraryId
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  const [showNewLibModal, setShowNewLibModal] = useState(false);
  const [newLibName, setNewLibName] = useState('');
  const [newLibIcon, setNewLibIcon] = useState<CatLibraryFolder['icon']>('paw');
  const [newLibTone, setNewLibTone] = useState<BadgeTone>('peach');

  const [confirmDeleteLibId, setConfirmDeleteLibId] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const uniqueBreedsCount = useMemo(() => {
    const ids = new Set(cats.map((c) => c.analysis.primaryMatch.breedId));
    return ids.size;
  }, [cats]);

  const filteredCats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cats.filter((cat) => {
      if (activeFilter === 'favorites' && !cat.isFavorite) return false;
      if (activeFilter !== 'all' && activeFilter !== 'favorites' && cat.libraryId !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        cat.nickname.toLowerCase().includes(q) ||
        cat.analysis.primaryMatch.name.toLowerCase().includes(q) ||
        cat.locationLabel.toLowerCase().includes(q) ||
        cat.spotTag.toLowerCase().includes(q)
      );
    });
  }, [cats, activeFilter, searchQuery]);

  const activeLibraryFolder = useMemo(
    () => libraries.find((l) => l.id === activeFilter) ?? null,
    [libraries, activeFilter],
  );

  const selectedCat = useMemo(
    () => cats.find((c) => c.id === selectedCatId) ?? null,
    [cats, selectedCatId],
  );

  const handleCreateLibrarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await onCreateLibrary({
        name: newLibName,
        icon: newLibIcon,
        tone: newLibTone,
      });
      setActiveFilter(created.id);
      setNewLibName('');
      setShowNewLibModal(false);
      onNotify(`Created library "${created.name}"!`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Please enter a library name.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      await onImportBackup(text);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not import backup file.');
    }
  };

  return (
    <section className="library-screen" aria-label="My Cat Library">
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only-input"
        onChange={handleImportFile}
      />

      {/* TOP SUMMARY & BACKUP ACTIONS */}
      <div className="library-hero-card">
        <div className="stats-trio">
          <div className="stat-box">
            <span className="stat-num">{cats.length}</span>
            <span className="stat-label">Cats</span>
          </div>
          <div className="stat-divider" />
          <div className="stat-box">
            <span className="stat-num">{uniqueBreedsCount}</span>
            <span className="stat-label">Breeds</span>
          </div>
          <div className="stat-divider" />
          <div className="stat-box">
            <span className="stat-num">{libraries.length}</span>
            <span className="stat-label">Libraries</span>
          </div>
        </div>

        <div className="backup-row">
          <button type="button" className="subtle-action-btn" onClick={onExportBackup}>
            <Download size={14} />
            <span>Backup</span>
          </button>
          <button
            type="button"
            className="subtle-action-btn"
            onClick={() => importInputRef.current?.click()}
          >
            <Upload size={14} />
            <span>Restore</span>
          </button>
        </div>
      </div>

      {/* CUSTOM LIBRARIES FILTER BAR */}
      <div className="library-tabs-header">
        <div className="chip-scroll-row">
          <button
            type="button"
            className={`library-tab-pill ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => {
              setActiveFilter('all');
              setConfirmDeleteLibId(null);
            }}
          >
            <span>All Cats ({cats.length})</span>
          </button>

          <button
            type="button"
            className={`library-tab-pill ${activeFilter === 'favorites' ? 'active' : ''}`}
            onClick={() => {
              setActiveFilter('favorites');
              setConfirmDeleteLibId(null);
            }}
          >
            <Heart size={14} />
            <span>Favorites</span>
          </button>

          {libraries.map((lib) => {
            const count = cats.filter((c) => c.libraryId === lib.id).length;
            return (
              <button
                key={lib.id}
                type="button"
                className={`library-tab-pill ${activeFilter === lib.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveFilter(lib.id);
                  setConfirmDeleteLibId(null);
                }}
              >
                {renderFolderIcon(lib.icon)}
                <span>
                  {lib.name} ({count})
                </span>
              </button>
            );
          })}

          <button
            type="button"
            className="new-library-pill"
            onClick={() => setShowNewLibModal(true)}
          >
            <FolderPlus size={14} />
            <span>New Library</span>
          </button>
        </div>
      </div>

      {/* OPTIONAL FOLDER MANAGEMENT BAR */}
      {activeLibraryFolder && (
        <div className="active-folder-bar">
          <span className={`tone-pill tone-${activeLibraryFolder.tone}`}>
            {renderFolderIcon(activeLibraryFolder.icon)} {activeLibraryFolder.name}
          </span>

          {confirmDeleteLibId !== activeLibraryFolder.id ? (
            <button
              type="button"
              className="subtle-delete-folder-btn"
              onClick={() => setConfirmDeleteLibId(activeLibraryFolder.id)}
            >
              <Trash2 size={14} /> Remove folder
            </button>
          ) : (
            <div className="folder-delete-confirm">
              <span>Keep cats &amp; delete folder?</span>
              <button
                type="button"
                className="danger-mini-btn"
                onClick={async () => {
                  await onDeleteLibrary(activeLibraryFolder.id);
                  setActiveFilter('all');
                  setConfirmDeleteLibId(null);
                }}
              >
                Yes
              </button>
              <button
                type="button"
                className="cancel-mini-btn"
                onClick={() => setConfirmDeleteLibId(null)}
              >
                No
              </button>
            </div>
          )}
        </div>
      )}

      {/* SEARCH INPUT */}
      {cats.length > 0 && (
        <div className="search-bar-wrap">
          <Search size={17} className="input-leading-icon" />
          <input
            type="search"
            className="clean-input padded-left"
            placeholder="Search by nickname, breed, or place…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      )}

      {/* CAT POLAROID GRID OR CUTE EMPTY STATE */}
      {filteredCats.length === 0 ? (
        <div className="empty-library-card">
          <SleepingLibraryCat />
          <h2 className="empty-title">
            {cats.length === 0 ? 'Your cat library is cozy & waiting' : 'No cats match this filter'}
          </h2>
          <p className="empty-subtitle">
            {cats.length === 0
              ? 'Snap a cat on your street, at a café, or at home to start your collection.'
              : 'Try clearing your search or scanning a new furry friend!'}
          </p>
          <button type="button" className="primary-pill-btn" onClick={onGoToScanner}>
            <Camera size={18} />
            <span>Scan a Cat</span>
          </button>
        </div>
      ) : (
        <div className="cat-grid">
          {filteredCats.map((cat) => {
            const pm = cat.analysis.primaryMatch;
            return (
              <button
                key={cat.id}
                type="button"
                className="cat-polaroid-card"
                onClick={() => setSelectedCatId(cat.id)}
              >
                <div className="polaroid-thumb-wrap">
                  <img
                    src={cat.thumbnailDataUrl}
                    alt={cat.nickname}
                    className="polaroid-thumb"
                    loading="lazy"
                  />
                  {cat.isFavorite && (
                    <span className="card-fav-badge" aria-label="Favorite cat">
                      <Heart size={13} fill="currentColor" />
                    </span>
                  )}
                </div>

                <div className="polaroid-caption">
                  <h3 className="polaroid-name">{cat.nickname}</h3>
                  <span className={`mini-breed-pill tone-${pm.tone}`}>{pm.name}</span>
                  {(cat.locationLabel || cat.spotTag) && (
                    <span className="polaroid-place">
                      <MapPin size={11} /> {[cat.spotTag, cat.locationLabel].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* NEW LIBRARY MODAL */}
      {showNewLibModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create Cat Library">
          <form className="compact-modal" onSubmit={handleCreateLibrarySubmit}>
            <div className="sheet-topbar">
              <h3 className="form-section-title">New Cat Library</h3>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setShowNewLibModal(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="field-group">
              <label htmlFor="new-library-name">Library Name</label>
              <input
                id="new-library-name"
                type="text"
                maxLength={32}
                required
                className="clean-input"
                placeholder="e.g. Istanbul Street Cats"
                value={newLibName}
                onChange={(e) => setNewLibName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <span>Choose Icon</span>
              <div className="chip-scroll-row">
                {FOLDER_ICONS.map((ic) => (
                  <button
                    key={ic.id}
                    type="button"
                    className={`choice-chip ${newLibIcon === ic.id ? 'active' : ''}`}
                    onClick={() => setNewLibIcon(ic.id)}
                  >
                    {renderFolderIcon(ic.id)} {ic.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span>Badge Color</span>
              <div className="chip-scroll-row">
                {FOLDER_TONES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`choice-chip ${newLibTone === t.id ? 'active' : ''}`}
                    onClick={() => setNewLibTone(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" className="primary-pill-btn full-width">
              <FolderPlus size={18} />
              <span>Create Library</span>
            </button>
          </form>
        </div>
      )}

      {/* CAT DETAIL SHEET */}
      {selectedCat && (
        <CatDetailSheet
          cat={selectedCat}
          libraries={libraries}
          onClose={() => setSelectedCatId(null)}
          onUpdate={onUpdateCat}
          onDelete={onDeleteCat}
          onNotify={onNotify}
        />
      )}
    </section>
  );
};
