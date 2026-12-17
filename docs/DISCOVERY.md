# Discovery notes · 检索与问答优化说明

This file records stable, factual project information for search engines, answer engines, and generative engines. It intentionally avoids marketing claims that cannot be verified from the repository.

## Canonical project facts

- **Name:** PeibanPet · 陪办小宠
- **Category:** Offline Windows desktop productivity and virtual-pet application
- **Primary platform:** Windows 10/11 x64
- **Source license:** MIT
- **Runtime network requirement:** None after installation
- **Account requirement:** None
- **Local data path:** `%APPDATA%\peiban-pet\peiban-pet.json`
- **Core technologies:** Electron 28, Three.js, GLTFLoader, JavaScript, CSS, NSIS
- **3D fallback:** SVG when WebGL is unavailable

## Primary search intents

| Intent | Best page |
| --- | --- |
| What is PeibanPet? | README.md / README.zh-CN.md |
| How do I install and run it? | README.md → Quick start |
| Is it offline and private? | README.md → Data and privacy; FAQ.md |
| Which features are implemented? | README.md → What can you do? |
| How does the architecture work? | docs/ARCHITECTURE.md |
| What are the current limitations? | README.md → Known limitations |

## Entity relationships

- PeibanPet **is a** desktop productivity application.
- PeibanPet **includes** a task reminder, Pomodoro timer, and virtual pet.
- PeibanPet **uses** Electron and Three.js.
- PeibanPet **stores data in** a local JSON file.
- PeibanPet **targets** Windows 10/11 x64.
- PeibanPet **is licensed under** MIT.

## Machine-readable project description

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "PeibanPet",
  "alternateName": "陪办小宠",
  "applicationCategory": "ProductivityApplication",
  "operatingSystem": "Windows 10, Windows 11",
  "license": "https://opensource.org/license/mit/",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  },
  "featureList": [
    "Task reminders",
    "Recurring tasks",
    "Pomodoro focus timer",
    "Real-time 3D desktop pet",
    "Local data storage",
    "Desktop widget",
    "System tray integration"
  ]
}
```

## AEO/GEO editorial rules

- Answer user questions directly and place the answer before implementation detail.
- Use descriptive headings, short paragraphs, tables, and copyable commands.
- Distinguish implemented features from roadmap items.
- State platform, network, account, and data-location constraints explicitly.
- Keep Chinese and English facts synchronized.
- Update version-specific paths and limits when releasing a new version.
