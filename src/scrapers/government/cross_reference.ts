import { generateSlug } from '../../shared/slug_generator.js';
import { extractCommonName } from '../../shared/name_normalizer.js';
import { log } from '../../shared/logger.js';
import type { RawPerson, MergedPerson, SourceTag, Contradiction } from './types.js';

/**
 * Normalize a name for matching: lowercase, remove accents, collapse spaces.
 */
function normalizeForMatch(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Check if two names likely refer to the same person.
 * Handles partial matches (e.g., "Paulo Rangel" matches "Paulo Alexandre Nascimento Rangel").
 */
function namesMatch(a: string, b: string): boolean {
  const na = normalizeForMatch(a);
  const nb = normalizeForMatch(b);

  if (na === nb) return true;

  // One name contains the other
  if (na.includes(nb) || nb.includes(na)) return true;

  // Compare first and last name tokens
  const tokensA = na.split(' ');
  const tokensB = nb.split(' ');

  if (tokensA.length >= 2 && tokensB.length >= 2) {
    const firstMatch = tokensA[0] === tokensB[0];
    const lastMatch = tokensA[tokensA.length - 1] === tokensB[tokensB.length - 1];
    if (firstMatch && lastMatch) return true;
  }

  return false;
}

/**
 * Merge multiple RawPerson entries for the same individual into a single MergedPerson.
 */
function mergeEntries(entries: RawPerson[]): MergedPerson {
  // Sort by source confidence: high > medium > low
  const confidenceOrder = { high: 0, medium: 1, low: 2 };
  const sorted = [...entries].sort(
    (a, b) => confidenceOrder[a.source.confidence] - confidenceOrder[b.source.confidence]
  );

  const primary = sorted[0];
  const sources: SourceTag[] = entries.map((e) => e.source);

  // Pick best value for each field (prefer higher confidence)
  const name = primary.name;
  const role = primary.role;
  const slug = generateSlug(name);

  // Detect contradictions
  const contradictions: string[] = [];

  // Check role consistency
  const roles = entries.map((e) => e.role).filter((r) => r);
  const uniqueRoles = [...new Set(roles.map(normalizeForMatch))];
  if (uniqueRoles.length > 1) {
    const rolesBySource = entries
      .map((e) => `${e.source.source_name}: "${e.role}"`)
      .join(', ');
    contradictions.push(`Role mismatch: ${rolesBySource}`);
  }

  // Check birth year consistency
  const birthYears = entries.map((e) => e.birth_year).filter((y) => y != null) as number[];
  const uniqueYears = [...new Set(birthYears)];
  if (uniqueYears.length > 1) {
    contradictions.push(`Birth year mismatch: ${uniqueYears.join(' vs ')}`);
  }

  // Check party consistency
  const parties = entries.map((e) => e.party).filter((p) => p != null) as string[];
  const uniqueParties = [...new Set(parties.map(normalizeForMatch))];
  if (uniqueParties.length > 1) {
    contradictions.push(`Party mismatch: ${parties.join(' vs ')}`);
  }

  return {
    slug,
    full_name: name,
    common_name: extractCommonName(name),
    role,
    ministry: entries.find((e) => e.ministry)?.ministry ?? null,
    party: entries.find((e) => e.party)?.party ?? null,
    birth_year: birthYears[0] ?? null,
    birth_place: entries.find((e) => e.birth_place)?.birth_place ?? null,
    gender: entries.find((e) => e.gender)?.gender ?? null,
    photo_url: entries.find((e) => e.photo_url)?.photo_url ?? null,
    wikipedia_url: entries.find((e) => e.wikipedia_url)?.wikipedia_url ?? null,
    wikidata_id: entries.find((e) => e.wikidata_id)?.wikidata_id ?? null,
    bio_summary: entries.find((e) => e.bio_summary)?.bio_summary ?? null,
    start_date: entries.find((e) => e.start_date)?.start_date ?? null,
    sources,
    primary_source: primary.source.source_name,
    confirmed_by_count: new Set(entries.map((e) => e.source.source_name)).size,
    has_contradictions: contradictions.length > 0,
    contradiction_notes: contradictions.length > 0 ? contradictions.join('; ') : null,
  };
}

/**
 * Cross-reference entries from multiple sources, merging entries for the same person.
 * Returns merged persons and a list of contradictions.
 */
export function crossReference(
  ...sourceLists: RawPerson[][]
): { merged: MergedPerson[]; contradictions: Contradiction[] } {
  log.heading('Cross-Reference');

  const allEntries = sourceLists.flat();
  log.info(`Total raw entries from all sources: ${allEntries.length}`);

  // Group by person identity
  const groups: RawPerson[][] = [];

  for (const entry of allEntries) {
    let found = false;
    for (const group of groups) {
      if (namesMatch(group[0].name, entry.name)) {
        group.push(entry);
        found = true;
        break;
      }
    }
    if (!found) {
      groups.push([entry]);
    }
  }

  log.info(`Identified ${groups.length} unique people`);

  // Merge each group
  const merged: MergedPerson[] = [];
  const contradictions: Contradiction[] = [];

  for (const group of groups) {
    const person = mergeEntries(group);
    merged.push(person);

    // Extract structured contradictions
    if (person.has_contradictions && person.contradiction_notes) {
      const notes = person.contradiction_notes.split('; ');
      for (const note of notes) {
        contradictions.push({
          person_name: person.full_name,
          person_slug: person.slug,
          field: note.split(' ')[0].toLowerCase(),
          source_a: group[0].source.source_name,
          value_a: note,
          source_b: group.length > 1 ? group[1].source.source_name : 'unknown',
          value_b: '',
          resolution: 'pending_review',
        });
      }
    }
  }

  // Stats
  const multiSource = merged.filter((p) => p.confirmed_by_count >= 2).length;
  const withContradictions = merged.filter((p) => p.has_contradictions).length;

  log.success(`Merged: ${merged.length} people`);
  log.info(`  Multi-source (2+): ${multiSource}`);
  log.info(`  With contradictions: ${withContradictions}`);

  return { merged, contradictions };
}
