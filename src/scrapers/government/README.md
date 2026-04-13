# Government Scraper

Multi-source scraper for the Portuguese Government (XXV Governo Constitucional).

## Sources (in priority order)

| Layer | Source | Role | Confidence |
|-------|--------|------|-----------|
| 1 | portugal.gov.pt | Official composition | High |
| 2a | Wikidata SPARQL | Structured data (Q-IDs, DOBs, images) | High |
| 2b | Wikipedia PT (governo page) | Full composition table | Medium |
| 2c | Wikipedia PT (individual pages) | Biographical enrichment | Medium |
| 3 | publico.pt + eco.sapo.pt | Role confirmation via search | Low |

### Sources not used

- **expresso.pt**: Blocked by anti-bot WAF (Cloudflare)
- **observador.pt**: Returns 402 on all endpoints
- **dre.pt**: Deferred (PDF parsing overkill for this phase)
- **Ministry individual sites**: Deferred (adjuntos/chefes de gabinete)

## How it works

1. **Wikidata SPARQL** returns ~11 members with Q-IDs, birth dates, images, Wikipedia links
2. **Wikipedia governo page** parses wikitables for the full composition (~60 entries, but many SEs listed without names)
3. **portugal.gov.pt** scrapes ministry area pages for ministers and named secretaries of state
4. **Cross-reference** merges entries by name matching, detecting contradictions
5. **Wikipedia individual pages** enrich merged persons with bios, birth years, photos
6. **Press validation** confirms ministers' roles via publico.pt and eco.sapo.pt search APIs

## Running

```bash
npm run scrape:government
```

## Output files

- `data/01_government_organizations.csv` — Ministries and parties
- `data/01_government_stakeholders.csv` — All government members
- `data/01_government_affiliations.csv` — Person-organization links
- `data/01_government_contradictions.json` — Contradictions for manual review
- `data/01_government_press_validation.json` — Press validation results

## Coverage

- PM: 1/1 (100%)
- Ministers: ~17-18 (100%)
- Secretaries of State: ~44 of ~43 expected (100%+)
- Total: ~65 people

## Contradictions

Contradictions are detected when sources disagree on:
- Role title (e.g., "Ministro da Justica" vs "Ministra da Justica")
- Birth year
- Party affiliation

These are logged to `01_government_contradictions.json` for manual review.
Most contradictions are minor (gendered vs non-gendered role titles, or Wikidata having XXIV government roles vs XXV).

## Limitations

1. **Wikidata is incomplete**: Only ~11 of ~60 government members are well-represented
2. **Wikipedia SE table**: Many secretaries listed as role titles without person names
3. **portugal.gov.pt minister names**: Extracted from h2 elements; some pages use "Biografia" as the heading instead of the person's name
4. **Press validation**: Only applied to ministers (not SEs) due to rate limiting
5. **No biographical data for most SEs**: Individual Wikipedia pages exist mainly for ministers
6. **XXIV vs XXV government noise**: Some portugal.gov.pt pages still link to the previous government
