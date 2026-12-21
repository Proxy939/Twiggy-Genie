# Dataset

| Folder | Contents | In git? |
|---|---|---|
| `raw/` | Official Twiggy files exactly as supplied: `restaurants.*`, `dishes.*`, `intents.json`, plus the supplier's `DATASET_README.md`. | Yes. About 1 MB, and tests depend on the ids. Never edit these files. |
| `processed/` | Anything generated from `raw/` (import reports, cleaned exports). | No. Regenerate it. |

Keep one copy of the dataset. Application code reads it only through `scripts/`, never from inside `app/`.

Some restaurant descriptions contain prompt-injection text on purpose. They are test data. Do not clean them.

Check the files (read-only, no database needed):

```bash
python scripts/validate_dataset.py
```
