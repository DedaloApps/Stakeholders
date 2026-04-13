# Example Scraper

This is a dummy scraper that generates hardcoded data to validate the pipeline end-to-end.

## What it produces

- `data/00_example_organizations.csv` — 3 fictional organizations
- `data/00_example_stakeholders.csv` — 5 fictional stakeholders
- `data/00_example_affiliations.csv` — 6 affiliations
- `data/00_example_relations.csv` — 1 family relation

## How to run

```bash
npm run scrape:example
```

## Purpose

Proves that the full pipeline works: schema validation, CSV writing, CSV reading, cross-reference checking, and JSON export. No network requests are made.
