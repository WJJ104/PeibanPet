# Architecture · 架构说明

## Overview

PeibanPet is an Electron application with one main process and three renderer surfaces. The main process owns all business state and persistence. Renderers access it through a narrow preload bridge.

```text
Main process
  ├── engine.js        Tasks, focus, pet, rewards, shop
  ├── store.js         JSON persistence and defaults
  ├── windows.js       Main, floating pet, and widget windows
  ├── tray.js          System tray menu
  └── ipc.js           Validated IPC channels
        │
        └── preload.js
              │
              ├── index.html     Main interface
              ├── pet.html       Floating 3D pet
              └── widget.html    Desktop widget
```

## Renderer pet stack

```text
pet-avatar.js     Shared pet host and SVG fallback
pet-3d.js         Three.js scene, lights, animation, particles, accessories
pet-avatar.css    SVG fallback and shared animation styling
assets/models/    Optimized GLB, embedded model, preview image
assets/vendor/    Local Three.js and GLTFLoader
```

The optimized GLB is embedded as a local JavaScript resource so runtime rendering does not depend on network access.

## Data flow

1. A renderer invokes an API exposed by `preload.js`.
2. `ipc.js` dispatches the request to the business engine.
3. The engine updates state, persists it through `store.js`, and emits events.
4. Interested renderers receive state updates and re-render.

## Storage

The application stores data in:

```text
%APPDATA%\peiban-pet\peiban-pet.json
```

No database server, cloud account, or analytics service is used.

## Testing

- `tests/engine.test.js` validates task, focus, pet, reward, shop, decay, and persistence behavior.
- `tests/pet3d-model.test.js` validates that the bundled GLB can be parsed and loaded.

## Extension boundaries

The current state model assumes one pet. Multi-pet support would require a pet collection, active-pet selection, and per-pet persistence. Cloud sync should remain opt-in and preserve the current local-first model.
