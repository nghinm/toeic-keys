# toeic-keys

Answer keys of recent TOEIC tests. View online at: https://nghinm.github.io/toeic-keys

## Adding New Data Files

### Folder Structure
```
data/
├── manifest.json          # Auto-generated (do not edit manually)
├── listening/            # All listening test files
│   └── *.json
└── reading/              # All reading test files
    └── *.json
```

### Setup (One-time)

```bash
# Clone repo
git clone https://github.com/nghinm/toeic-keys.git
cd toeic-keys

# Enable git hooks (Node.js required)
node scripts/setup.js
```

Works on **Windows**, **Mac**, and **Linux**. After this, every `git commit` will automatically update `manifest.json`.

### How to Add

1. **Add JSON file** to `data/listening/` or `data/reading/`

2. **Commit changes:**
   ```bash
   git add .
   git commit -m "Add new test file"
   git push
   ```

   The `manifest.json` will be **automatically updated** by the pre-commit hook.

### JSON File Format

Each file is a **compact JSON array** (no pretty-print). Every record is an array of field values in fixed order (not an object with keys).

| Index | Field | Listening | Reading |
|-------|-------|-----------|---------|
| `[i][0]` | test-name | ✓ | ✓ |
| `[i][1]` | sub-category | ✓ | ✓ |
| `[i][2]` | category | ✓ | ✓ |
| `[i][3]` | first-image (object, see below) | ✓ | — |
| `[i][3]` | first-line (first-line string or array of first-lines) | — | ✓ |
| `[i][4]` | keys | ✓ | ✓ |

**Listening** (`data/listening/*.json`):
```json
[["TEST 1","2","HACKER",{"svg":"<svg>...</svg>","width":845,"height":1257,"isOutdoor":false,"peopleCount":1},["A","B"]]]
```

Fields of the first-image object `[i][3]`:

| Field | Type | Description |
|-------|------|-------------|
| `svg` | string | SVG markup with the image embedded as base64 WebP |
| `width` | integer | Image width in px |
| `height` | integer | Image height in px |
| `isOutdoor` | boolean | `true` if the scene is outdoors, `false` if indoors |
| `peopleCount` | integer | Number of real people visible, including recognizable people in the background (not mannequins, photos or paintings); `0` if none |

`isOutdoor` and `peopleCount` are filled in by looking at the image. The listening filters use them, so set both when adding a new file: a record without them is hidden while the matching filter is on.

**Reading** (`data/reading/*.json`):
```json
[["TEST 1","2","HACKER","This is the first line of the passage",["Answer of question 1","Answer of questionn 2"]]]
```

### Development
```bash
# Run locally
npx serve .

# Generate manifest manually
node scripts/generate-manifest.js

# Setup git hooks
node scripts/setup.js
```
