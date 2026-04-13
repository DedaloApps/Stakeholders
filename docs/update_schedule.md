# Update Schedule

When to re-run each scraper.

| Category | Trigger | Frequency |
|----------|---------|-----------|
| Deputies | General election, mid-term changes | Every 4 years + ad hoc |
| Government | Government formation, reshuffles | Ad hoc |
| Parties | Annual review | Yearly |
| Municipalities | Local elections | Every 4 years |
| Regulators | Board appointments | Semi-annual |

## How to update

```bash
# Re-run a specific scraper
npm run scrape -- <category>

# Validate the output
npm run validate

# Export updated JSON
npm run export
```

Always validate after scraping. Never commit CSVs that fail validation.
