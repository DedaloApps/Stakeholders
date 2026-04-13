import type { Stakeholder, Organization, Affiliation } from '../../../shared/types.js';
import type { MergedPerson, SourceTag } from '../types.js';
import { generateOrgSlug } from '../../../shared/slug_generator.js';

const SCRAPER_VERSION = '0.1.0';
const TODAY = new Date().toISOString().slice(0, 10);

/**
 * Build organization entries for the government.
 */
export function buildOrganizations(people: MergedPerson[]): Organization[] {
  const orgs: Organization[] = [];
  const seen = new Set<string>();

  // Presidency of the Council of Ministers (parent org)
  const pcmSlug = 'presidencia-conselho-ministros';
  orgs.push({
    slug: pcmSlug,
    name: 'Presidencia do Conselho de Ministros',
    short_name: 'PCM',
    organization_type: 'government_ministry',
    description: 'Orgao central do Governo de Portugal (XXV Governo Constitucional)',
    founded_year: 2025,
    dissolved_year: null,
    parent_organization_slug: null,
    official_url: 'https://www.portugal.gov.pt/pt/gc25',
    wikipedia_url: 'https://pt.wikipedia.org/wiki/XXV_Governo_Constitucional_de_Portugal',
    wikidata_id: 'Q134130064',
    evidence_url: 'https://www.portugal.gov.pt/pt/gc25/governo/composicao',
    evidence_date: TODAY,
    data_source: 'portugal.gov.pt',
    scraper_version: SCRAPER_VERSION,
  });
  seen.add(pcmSlug);

  // Extract unique ministries from people
  const ministries = new Set<string>();
  for (const p of people) {
    if (p.ministry) ministries.add(p.ministry);
  }

  for (const ministry of ministries) {
    const slug = generateOrgSlug(ministry, 'government_ministry');
    if (seen.has(slug)) continue;
    seen.add(slug);

    orgs.push({
      slug,
      name: ministry,
      short_name: null,
      organization_type: 'government_ministry',
      description: null,
      founded_year: null,
      dissolved_year: null,
      parent_organization_slug: pcmSlug,
      official_url: null,
      wikipedia_url: null,
      wikidata_id: null,
      evidence_url: 'https://www.portugal.gov.pt/pt/gc25/governo/composicao',
      evidence_date: TODAY,
      data_source: 'portugal.gov.pt',
      scraper_version: SCRAPER_VERSION,
    });
  }

  // Add political parties found
  const parties = new Set<string>();
  for (const p of people) {
    if (p.party) parties.add(p.party);
  }

  for (const party of parties) {
    const slug = generateOrgSlug(party, 'political_party');
    if (seen.has(slug)) continue;
    seen.add(slug);

    orgs.push({
      slug,
      name: party,
      short_name: null,
      organization_type: 'political_party',
      description: null,
      founded_year: null,
      dissolved_year: null,
      parent_organization_slug: null,
      official_url: null,
      wikipedia_url: null,
      wikidata_id: null,
      evidence_url: 'https://pt.wikipedia.org/wiki/XXV_Governo_Constitucional_de_Portugal',
      evidence_date: TODAY,
      data_source: 'wikipedia_pt',
      scraper_version: SCRAPER_VERSION,
    });
  }

  return orgs;
}

/**
 * Convert merged persons to stakeholder CSV records.
 */
export function buildStakeholders(people: MergedPerson[], orgs: Organization[]): Stakeholder[] {
  const orgSlugs = new Set(orgs.map((o) => o.slug));

  return people.map((p) => {
    const bestSource = p.sources.find((s) => s.confidence === 'high') ?? p.sources[0];
    const orgSlug = p.ministry ? generateOrgSlug(p.ministry, 'government_ministry') : null;
    const partySlug = p.party ? generateOrgSlug(p.party, 'political_party') : null;

    // Determine affiliation type from role
    let govExtId: string | null = null;
    if (p.wikidata_id) {
      govExtId = p.wikidata_id;
    }

    const sourcesJson: SourceTag[] = p.sources;

    return {
      slug: p.slug,
      full_name: p.full_name,
      common_name: p.common_name,
      gender: p.gender,
      birth_year: p.birth_year,
      birth_place: p.birth_place,
      current_role: p.role,
      current_organization_slug: orgSlug && orgSlugs.has(orgSlug) ? orgSlug : null,
      primary_party_slug: partySlug && orgSlugs.has(partySlug) ? partySlug : null,
      biographical_summary: p.bio_summary?.slice(0, 500) ?? null,
      photo_url: p.photo_url,
      wikipedia_url: p.wikipedia_url,
      wikidata_id: p.wikidata_id,
      parliament_external_id: null,
      government_external_id: govExtId,
      official_url: null,
      active: true,
      evidence_url: bestSource.source_url,
      evidence_date: bestSource.accessed_at,
      notes: null,
      data_source: p.primary_source,
      scraper_version: SCRAPER_VERSION,
      sources_json: JSON.stringify(sourcesJson),
      primary_source: p.primary_source,
      confirmed_by_count: p.confirmed_by_count,
      has_contradictions: p.has_contradictions,
      contradiction_notes: p.contradiction_notes,
    };
  });
}

/**
 * Build affiliation entries linking stakeholders to their ministry/role.
 */
export function buildAffiliations(people: MergedPerson[], orgs: Organization[]): Affiliation[] {
  const orgSlugs = new Set(orgs.map((o) => o.slug));
  const affiliations: Affiliation[] = [];

  for (const p of people) {
    const orgSlug = p.ministry ? generateOrgSlug(p.ministry, 'government_ministry') : null;
    const bestSource = p.sources.find((s) => s.confidence === 'high') ?? p.sources[0];

    // Determine affiliation type
    let affiliationType: string;
    const roleLower = p.role.toLowerCase();
    if (roleLower.includes('primeiro-ministro')) {
      affiliationType = 'leader';
    } else if (roleLower.includes('ministr')) {
      affiliationType = 'minister';
    } else if (roleLower.includes('secretári') || roleLower.includes('secretari')) {
      affiliationType = 'secretary_of_state';
    } else {
      affiliationType = 'other';
    }

    if (orgSlug && orgSlugs.has(orgSlug)) {
      affiliations.push({
        stakeholder_slug: p.slug,
        organization_slug: orgSlug,
        role: p.role || 'Membro do Governo',
        affiliation_type: affiliationType as Affiliation['affiliation_type'],
        start_date: p.start_date,
        end_date: null,
        is_current: true,
        evidence_url: bestSource.source_url,
        data_source: bestSource.source_name,
      });
    }

    // Party affiliation
    if (p.party) {
      const partySlug = generateOrgSlug(p.party, 'political_party');
      if (orgSlugs.has(partySlug)) {
        affiliations.push({
          stakeholder_slug: p.slug,
          organization_slug: partySlug,
          role: 'Membro',
          affiliation_type: 'member',
          start_date: null,
          end_date: null,
          is_current: true,
          evidence_url: bestSource.source_url,
          data_source: bestSource.source_name,
        });
      }
    }
  }

  return affiliations;
}
