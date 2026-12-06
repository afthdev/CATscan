import React, { useCallback, useEffect, useState } from "react";
import { BookHeart, Camera } from "lucide-react";
import { CameraScannerView } from "./components/CameraScannerView";
import { CatLogoMark } from "./components/CatIllustrations";
import { CatLibraryView } from "./components/CatLibraryView";
import {
  createLibrary,
  deleteCapturedCat,
  deleteLibrary,
  exportLibraryBackup,
  importLibraryBackup,
  listCapturedCats,
  listLibraries,
  saveCapturedCat,
  updateCapturedCat,
} from "./services/catLibraryDb";
import type { BadgeTone, CapturedCat, CatLibraryFolder } from "./types/cat";

type ActiveTab = "scan" | "library";

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("scan");
  const [cats, setCats] = useState<CapturedCat[]>([]);
  const [libraries, setLibraries] = useState<CatLibraryFolder[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const refreshAll = useCallback(async () => {
    try {
      const [loadedLibs, loadedCats] = await Promise.all([
        listLibraries(),
        listCapturedCats(),
      ]);
      setLibraries(loadedLibs);
      setCats(loadedCats);
    } catch {
      showToast("Could not load local cat library.");
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleSaveCat = useCallback(
    async (cat: CapturedCat) => {
      const saved = await saveCapturedCat(cat);
      setCats((prev) => [saved, ...prev]);
      showToast(`Saved ${saved.nickname} to your cat library! 🐾`);
    },
    [showToast],
  );

  const handleCreateLibrary = useCallback(
    async (input: {
      name: string;
      icon: CatLibraryFolder["icon"];
      tone: BadgeTone;
    }) => {
      const created = await createLibrary(input);
      setLibraries((prev) => [...prev, created]);
      return created;
    },
    [],
  );

  const handleDeleteLibrary = useCallback(
    async (libraryId: string) => {
      await deleteLibrary(libraryId);
      await refreshAll();
      showToast("Removed library folder (your cats stay safe in All Cats).");
    },
    [refreshAll, showToast],
  );

  const handleUpdateCat = useCallback(
    async (
      catId: string,
      patch: Partial<
        Pick<
          CapturedCat,
          "nickname" | "libraryId" | "locationLabel" | "notes" | "isFavorite"
        >
      >,
    ) => {
      const updated = await updateCapturedCat(catId, patch);
      setCats((prev) => prev.map((c) => (c.id === catId ? updated : c)));
    },
    [],
  );

  const handleDeleteCat = useCallback(
    async (catId: string) => {
      await deleteCapturedCat(catId);
      setCats((prev) => prev.filter((c) => c.id !== catId));
      showToast("Removed cat from library.");
    },
    [showToast],
  );

  const handleExportBackup = useCallback(async () => {
    const payload = await exportLibraryBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `catscan-library-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Downloaded cat library backup!");
  }, [showToast]);

  const handleImportBackup = useCallback(
    async (rawJson: string) => {
      const stats = await importLibraryBackup(rawJson);
      await refreshAll();
      showToast(
        `Restored ${stats.catsCount} cats across ${stats.librariesCount} libraries!`,
      );
    },
    [refreshAll, showToast],
  );

  return (
    <div className="app-shell">
      {/* MINIMALIST TOP HEADER */}
      <header className="top-bar">
        <div className="brand-lockup">
          <CatLogoMark size={36} />
          <div>
            <span className="brand-name">CATscan</span>
            <span className="brand-tagline">Cat Identifier</span>
          </div>
        </div>

        <button
          type="button"
          className="header-library-badge"
          onClick={() =>
            setActiveTab(activeTab === "scan" ? "library" : "scan")
          }
          aria-label="Switch between Scanner and Cat Library"
        >
          {activeTab === "scan" ? `${cats.length} Saved` : "Scan Cat"}
        </button>
      </header>

      {/* MAIN MOBILE VIEWPORT */}
      <main className="main-content">
        {activeTab === "scan" ? (
          <CameraScannerView
            libraries={libraries}
            onSaveCat={handleSaveCat}
            onCreateLibrary={handleCreateLibrary}
            onOpenLibrary={() => setActiveTab("library")}
            onNotify={showToast}
          />
        ) : (
          <CatLibraryView
            cats={cats}
            libraries={libraries}
            onCreateLibrary={handleCreateLibrary}
            onDeleteLibrary={handleDeleteLibrary}
            onUpdateCat={handleUpdateCat}
            onDeleteCat={handleDeleteCat}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onGoToScanner={() => setActiveTab("scan")}
            onNotify={showToast}
          />
        )}
      </main>

      {/* SOFT TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="cute-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      {/* SIMPLE 2-TAB FLOATING MOBILE NAVIGATION */}
      <nav className="bottom-nav" aria-label="Primary Navigation">
        <button
          type="button"
          className={`nav-tab ${activeTab === "scan" ? "active" : ""}`}
          onClick={() => setActiveTab("scan")}
        >
          <Camera size={20} />
          <span>Scan Cat</span>
        </button>

        <button
          type="button"
          className={`nav-tab ${activeTab === "library" ? "active" : ""}`}
          onClick={() => setActiveTab("library")}
        >
          <BookHeart size={20} />
          <span>My Library</span>
          {cats.length > 0 && (
            <span className="nav-count-dot">{cats.length}</span>
          )}
        </button>
      </nav>
    </div>
  );
};

export default App;
