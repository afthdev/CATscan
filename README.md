# CATscan 🐾

**CATscan** is a cute, minimalist, mobile-first Progressive Web App (PWA) to capture cats anywhere around the world, accurately identify their breed & coat type using AI vision, and organize your spotted cats into personal collections.

## Features

- **Effortless Cat Scanner**: Start your mobile rear/front camera or pick any cat photo with one tap.
- **Accurate Hybrid AI Feline Recognition**:
  - **Cat Gatekeeper**: Confirms a cat is actually in frame before classifying.
  - **32+ Purebred & World Cat Profiles**: Accurately identifies both pedigreed breeds (*British Shorthair, Scottish Fold, Siamese, Ragdoll, Maine Coon, Bengal, Persian, Sphynx, Russian Blue, Abyssinian, Birman, Devon Rex, Japanese Bobtail, Munchkin*, etc.) and real-world street & domestic coat types (*Orange Ginger Tabby, Mackerel Tabby, Tuxedo, Calico, Tortoiseshell, Cow Cat, House Panther*).
  - **Works Out-of-the-Box Offline-Ready**: Runs quantized CLIP vision inference locally inside a Web Worker (`@huggingface/transformers` + same-origin ONNX WASM) with zero API keys required.
  - **Optional Cloud Precision**: Start the local secure BFF (`npm run dev:bff` with `GEMINI_API_KEY`) to automatically upgrade scans to Gemini Vision (`gemini-2.5-flash`) while keeping secrets strictly off the browser.
- **Personal Cat Libraries**:
  - Save captured cats instantly to IndexedDB with zero sign-up friction.
  - Create custom libraries (e.g., *Street Cats*, *My Cats*, *World Travels*, *Cat Cafés*), mark favorites, add location & memory notes, export Polaroid Cat Cards as PNGs, and back up/restore JSON collections.
- **Installable Mobile PWA**: Add to your iOS or Android Home Screen for a full-screen native-feel experience.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173` on your browser (or install to your mobile Home Screen).

### Optional: Enable Gemini Vision BFF

```bash
GEMINI_API_KEY="your_key_here" npm run dev:bff
```

### Scripts

- `npm run dev` — Start Vite dev server on `127.0.0.1:5173`
- `npm run dev:bff` — Start optional secure local BFF server on `127.0.0.1:8787`
- `npm test` — Run unit & security test suite (`vitest`)
- `npm run build` — Type-check and build production PWA bundle (`dist/`)
