# Methodology

## Principles

1. **Every record must have evidence.** The `evidence_url` and `evidence_date` fields are mandatory. No record enters the dataset without a traceable source.

2. **Public figures only.** This dataset covers people in public political roles. Private individuals (family members without public roles, staff below a certain level) are excluded.

3. **Source hierarchy.** When sources conflict:
   - Official government/parliamentary sources take precedence
   - Wikidata is preferred for structured data (dates, IDs)
   - Wikipedia PT is used for biographical context
   - News sources are used only when official sources are insufficient

4. **No speculation.** If a fact cannot be verified from public sources, it is not included. Nullable fields exist for a reason.

5. **Family relations.** Only included when both parties are public figures with their own stakeholder records. A deputy's spouse is only listed if the spouse is also a public figure. Private family members are never included.

6. **Minors.** Never included, regardless of public role of parents.

## Data quality

- All CSVs pass Zod schema validation before being committed
- Cross-reference integrity is checked (all FKs resolve)
- Duplicate slugs are detected across files
- Scraper version is recorded for traceability

## Versioning

- Each scraper records its version in the output
- CSVs are committed to git, providing full history
- Re-running a scraper overwrites previous output for that category

## Update policy

- **Deputies**: Re-run after each general election or significant mid-term changes
- **Government**: Re-run after government formation or reshuffles
- **Parties**: Annual refresh
- **Municipalities**: Re-run after local elections
- **Regulators**: Semi-annual refresh
