import { resolve, dirname } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { log } from '../../shared/logger.js';
import { writeStakeholderCSV, writeOrganizationCSV, writeAffiliationCSV } from '../../shared/csv_writer.js';
import { parsePortugalGov } from './parsers/parse_portugalgov.js';
import { parseWikidata } from './parsers/parse_wikidata.js';
import { parseWikipediaGoverno } from './parsers/parse_wikipedia_governo.js';
import { parseWikipediaIndividual } from './parsers/parse_wikipedia_individual.js';
import { batchValidatePress } from './parsers/parse_press.js';
import { crossReference } from './cross_reference.js';
import { buildOrganizations, buildStakeholders, buildAffiliations } from './transformers/to_csv_format.js';
import type { RawPerson, PressValidation } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__dirname, '../../../data');

export async function scrapeGovernment(): Promise<void> {
  log.heading('Government Scraper — Multi-Source Pipeline');
  const startTime = Date.now();

  // === Phase A: Wikidata (structured, Q-IDs) ===
  let wikidataResults: RawPerson[] = [];
  try {
    wikidataResults = await parseWikidata();
  } catch (err) {
    log.error(`Wikidata failed (non-blocking): ${err instanceof Error ? err.message : err}`);
  }

  // === Phase B: Wikipedia governo page (table parsing) ===
  let wikiResults: RawPerson[] = [];
  try {
    wikiResults = await parseWikipediaGoverno();
  } catch (err) {
    log.error(`Wikipedia governo failed (non-blocking): ${err instanceof Error ? err.message : err}`);
  }

  // === Phase C: portugal.gov.pt (official source) ===
  let govResults: RawPerson[] = [];
  try {
    govResults = await parsePortugalGov();
  } catch (err) {
    log.error(`portugal.gov.pt failed (non-blocking): ${err instanceof Error ? err.message : err}`);
  }

  // Filter out non-person entries (role titles without actual person names)
  const isPersonEntry = (p: RawPerson): boolean => {
    const name = p.name.trim();
    if (name.length < 4) return false;
    // Role titles typically start with "Secretári", "Ministro", etc.
    if (/^(Secretári|Ministr|Primeiro|Vice|Adjunt)/i.test(name)) return false;
    // Must have at least 2 words, each capitalized
    const words = name.split(/\s+/);
    if (words.length < 2) return false;
    // Filter common noise from gov.pt
    if (/^(XXIV|XXV|Ver\s+mais|Intervenção|Fundo|Cabo|União)/i.test(name)) return false;
    return true;
  };

  govResults = govResults.filter(isPersonEntry);
  wikiResults = wikiResults.filter(isPersonEntry);

  log.info(`After filtering non-person entries: gov=${govResults.length}, wiki=${wikiResults.length}, wikidata=${wikidataResults.length}`);

  // === Cross-reference all sources ===
  const { merged, contradictions } = crossReference(
    govResults,
    wikiResults,
    wikidataResults
  );

  // === Phase B2: Wikipedia individual pages for enrichment ===
  log.heading('Camada 2c: Wikipedia Individual Pages');
  let enrichedCount = 0;
  for (const person of merged) {
    if (person.wikipedia_url) {
      const wikiData = await parseWikipediaIndividual(
        person.wikipedia_url,
        person.full_name
      );
      if (wikiData) {
        // Enrich with Wikipedia data
        if (!person.birth_year && wikiData.birth_year) person.birth_year = wikiData.birth_year;
        if (!person.birth_place && wikiData.birth_place) person.birth_place = wikiData.birth_place;
        if (!person.gender && wikiData.gender) person.gender = wikiData.gender;
        if (!person.bio_summary && wikiData.bio_summary) person.bio_summary = wikiData.bio_summary;
        if (!person.photo_url && wikiData.photo_url) person.photo_url = wikiData.photo_url;
        person.sources.push(wikiData.source);
        person.confirmed_by_count = new Set(person.sources.map((s) => s.source_name)).size;
        enrichedCount++;
      }
    }
  }
  log.success(`Wikipedia individual enrichment: ${enrichedCount}/${merged.length} people enriched`);

  // === Phase D: Press validation — ministers + PM only (to keep runtime manageable) ===
  let pressResults: PressValidation[] = [];
  try {
    const ministersForPress = merged.filter((p) => {
      const r = p.role.toLowerCase();
      return r.includes('primeiro-ministro') || (r.includes('ministr') && !r.includes('secretári'));
    });
    log.info(`Press validation for ${ministersForPress.length} ministers (skipping SEs for speed)`);

    pressResults = await batchValidatePress(
      ministersForPress.map((p) => ({ name: p.full_name, role: p.role }))
    );

    // Add press sources to merged people
    for (const validation of pressResults) {
      if (validation.found) {
        const person = merged.find(
          (p) =>
            p.full_name.toLowerCase() === validation.person_name.toLowerCase()
        );
        if (person) {
          person.sources.push({
            source_name: validation.source_name,
            source_url: validation.source_url,
            accessed_at: new Date().toISOString().slice(0, 10),
            fields_provided: validation.confirms_role ? ['role_confirmation'] : ['mention'],
            confidence: 'low',
          });
          person.confirmed_by_count = new Set(
            person.sources.map((s) => s.source_name)
          ).size;
        }
      }
    }
  } catch (err) {
    log.error(`Press validation failed (non-blocking): ${err instanceof Error ? err.message : err}`);
  }

  // === Build CSV outputs ===
  log.heading('Building CSV Outputs');

  const organizations = buildOrganizations(merged);
  const stakeholders = buildStakeholders(merged, organizations);
  const affiliations = buildAffiliations(merged, organizations);

  await writeOrganizationCSV(
    resolve(DATA_DIR, '01_government_organizations.csv'),
    organizations
  );
  await writeStakeholderCSV(
    resolve(DATA_DIR, '01_government_stakeholders.csv'),
    stakeholders
  );
  await writeAffiliationCSV(
    resolve(DATA_DIR, '01_government_affiliations.csv'),
    affiliations
  );

  // Write contradictions file
  const contradictionReport = {
    generated_at: new Date().toISOString(),
    total_contradictions: contradictions.length,
    contradictions,
  };
  await writeFile(
    resolve(DATA_DIR, '01_government_contradictions.json'),
    JSON.stringify(contradictionReport, null, 2),
    'utf-8'
  );

  // Write press validation report
  const pressReport = {
    generated_at: new Date().toISOString(),
    total_validations: pressResults.length,
    confirmed: pressResults.filter((v) => v.confirms_role).length,
    found_but_unconfirmed: pressResults.filter((v) => v.found && !v.confirms_role).length,
    not_found: pressResults.filter((v) => !v.found).length,
    validations: pressResults,
  };
  await writeFile(
    resolve(DATA_DIR, '01_government_press_validation.json'),
    JSON.stringify(pressReport, null, 2),
    'utf-8'
  );

  // === Summary ===
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  log.heading('Final Summary');
  log.info(`Organizations: ${organizations.length}`);
  log.info(`Stakeholders:  ${stakeholders.length}`);
  log.info(`Affiliations:  ${affiliations.length}`);
  log.info(`Contradictions: ${contradictions.length}`);

  // Source distribution
  const sourceDistribution = new Map<number, number>();
  for (const s of stakeholders) {
    const count = s.confirmed_by_count ?? 1;
    sourceDistribution.set(count, (sourceDistribution.get(count) ?? 0) + 1);
  }
  log.info('Source distribution:');
  for (const [count, people] of [...sourceDistribution.entries()].sort((a, b) => a[0] - b[0])) {
    log.info(`  ${count} source(s): ${people} people`);
  }

  // Role breakdown
  const pm = stakeholders.filter((s) => s.current_role?.toLowerCase().includes('primeiro-ministro')).length;
  const ministers = stakeholders.filter((s) => {
    const r = s.current_role?.toLowerCase() ?? '';
    return r.includes('ministr') && !r.includes('primeiro');
  }).length;
  const ses = stakeholders.filter((s) => {
    const r = s.current_role?.toLowerCase() ?? '';
    return r.includes('secretári') || r.includes('secretari');
  }).length;
  const other = stakeholders.length - pm - ministers - ses;

  log.info('Role breakdown:');
  log.info(`  Primeiro-Ministro: ${pm}`);
  log.info(`  Ministros: ${ministers}`);
  log.info(`  Secretarios de Estado: ${ses}`);
  if (other > 0) log.info(`  Outros: ${other}`);

  log.success(`Government scraper complete in ${elapsed}s`);
}
