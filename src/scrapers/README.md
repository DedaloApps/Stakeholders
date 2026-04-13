# Scrapers

Each subdirectory contains a scraper for a specific category of stakeholders.

## Adding a new scraper

1. Create a new directory: `src/scrapers/<category>/`
2. Create the main file: `scrape_<category>.ts`
3. Export an async function named `scrape<Category>()` that:
   - Fetches data from the source
   - Validates each record against the appropriate Zod schema
   - Writes CSV files to `data/<prefix>_<category>_<type>.csv`
4. Register the scraper in `src/cli/scrape.ts`
5. Add a `README.md` documenting the source, methodology, and limitations

## Naming conventions

- Directory: lowercase, underscores for multi-word (`_example`, `deputies`, `municipalities`)
- CSV files: `<NN>_<category>_<type>.csv` where NN is a two-digit prefix
- Functions: `scrape<Category>()` (camelCase)

## Planned categories

| # | Category | Source | Status |
|---|----------|--------|--------|
| 00 | example | hardcoded | done |
| 01 | deputies | parlamento.pt | planned |
| 02 | government | governo.pt | planned |
| 03 | parties | wikipedia/wikidata | planned |
| 04 | municipalities | autarquicas | planned |
| 05 | regulators | various | planned |
