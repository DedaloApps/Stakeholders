# Stakeholders

Data factory for Portuguese political stakeholders. Produces validated CSV files that are imported into the [INSPECT](https://github.com/DedaloApps/inspect) project.

## What this is

A collection of TypeScript scrapers that gather, validate, and export structured data about Portuguese political figures, organizations, and their relationships. Each scraper targets a specific data source and produces standardized CSV files.

This project is **completely independent** from INSPECT. It has no Supabase connection, no credentials, no runtime dependencies on INSPECT. It is purely a data pipeline.

## Quick start

```bash
npm install

# Run the example scraper (hardcoded dummy data)
npm run scrape:example

# Validate all CSVs
npm run validate

# Export to consolidated JSON
npm run export

# Type check
npm run typecheck
```

## How it works

1. **Scrape**: Each scraper collects data from a specific source and writes validated CSV files to `data/`
2. **Validate**: Validators check schema conformance, duplicate slugs, and referential integrity
3. **Export**: The exporter consolidates all CSVs into a single JSON file in `exports/`
4. **Import**: INSPECT reads the JSON or CSVs independently (not part of this project)

## Adding a new scraper

See [src/scrapers/README.md](src/scrapers/README.md) for instructions.

## Data categories

| # | Category | Source | Status |
|---|----------|--------|--------|
| 00 | example | hardcoded | done |
| 01 | deputies | parlamento.pt | planned |
| 02 | government | governo.pt | planned |
| 03 | parties | wikipedia/wikidata | planned |
| 04 | municipalities | autarquicas.pt | planned |
| 05 | regulators | various | planned |

## Project structure

```
data/           CSV files (committed to git)
raw/            Temporary scraping artifacts (gitignored)
exports/        Consolidated JSON (gitignored)
src/shared/     Utilities (CSV, HTTP, logging, slugs)
src/schemas/    Zod validation schemas
src/scrapers/   One directory per data source
src/validators/ Data quality checks
src/exporters/  JSON export
src/cli/        CLI entry points
docs/           Documentation
```

## Documentation

- [CSV Schemas](docs/csv_schemas.md) — Field-by-field documentation
- [Data Sources](docs/data_sources.md) — Sources per category
- [Methodology](docs/methodology.md) — Data collection principles
- [Update Schedule](docs/update_schedule.md) — When to re-run scrapers

## Principles

- Every record must have a traceable source (`evidence_url` + `evidence_date`)
- No private individuals (only public figures with public roles)
- No credentials hardcoded; future API keys go in `.env`
- Deterministic output (same source data = same CSVs)
- Strict TypeScript, Zod validation on all outputs
