import { log } from '../../../shared/logger.js';
import type { RawPerson, SourceTag } from '../types.js';

const SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';
const TODAY = new Date().toISOString().slice(0, 10);

const SPARQL_QUERY = `
SELECT DISTINCT ?person ?personLabel ?position ?positionLabel ?start ?party ?partyLabel ?dob ?image ?article
WHERE {
  ?person p:P39 ?statement .
  ?statement ps:P39 ?position .
  ?position wdt:P17 wd:Q45 .
  ?position rdfs:label ?posLabel .
  FILTER(LANG(?posLabel) = "pt")
  FILTER(
    CONTAINS(?posLabel, "Ministro") ||
    CONTAINS(?posLabel, "Secretário de Estado") ||
    CONTAINS(?posLabel, "Primeiro-Ministro") ||
    CONTAINS(?posLabel, "Vice-Primeiro")
  )
  ?statement pq:P580 ?start .
  FILTER(?start >= "2024-04-01"^^xsd:dateTime)
  FILTER NOT EXISTS { ?statement pq:P582 ?end . }
  OPTIONAL { ?person wdt:P102 ?party . }
  OPTIONAL { ?person wdt:P569 ?dob . }
  OPTIONAL { ?person wdt:P18 ?image . }
  OPTIONAL {
    ?article schema:about ?person .
    ?article schema:isPartOf <https://pt.wikipedia.org/> .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en" . }
}
ORDER BY ?positionLabel ?personLabel
`;

interface WikidataResult {
  results: {
    bindings: Array<{
      person: { value: string };
      personLabel: { value: string };
      position: { value: string };
      positionLabel: { value: string };
      start?: { value: string };
      party?: { value: string };
      partyLabel?: { value: string };
      dob?: { value: string };
      image?: { value: string };
      article?: { value: string };
    }>;
  };
}

function extractQID(uri: string): string {
  return uri.split('/').pop() ?? '';
}

function makeSource(fields: string[]): SourceTag {
  return {
    source_name: 'wikidata',
    source_url: 'https://www.wikidata.org/wiki/' + 'Special:Query',
    accessed_at: TODAY,
    fields_provided: fields,
    confidence: 'high',
  };
}

export async function parseWikidata(): Promise<RawPerson[]> {
  log.heading('Camada 2a: Wikidata SPARQL');

  const url = `${SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(SPARQL_QUERY)}`;

  const response = await fetch(url, {
    headers: {
      'User-Agent': 'DedaloStakeholders/1.0 (https://github.com/DedaloApps/Stakeholders)',
      'Accept': 'application/sparql-results+json',
    },
  });

  if (!response.ok) {
    throw new Error(`Wikidata SPARQL returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as WikidataResult;
  const bindings = data.results.bindings;

  log.info(`Wikidata returned ${bindings.length} results`);

  const people: RawPerson[] = bindings.map((b) => {
    const fields: string[] = ['name', 'role', 'wikidata_id'];
    if (b.dob) fields.push('birth_year');
    if (b.party) fields.push('party');
    if (b.image) fields.push('photo_url');
    if (b.article) fields.push('wikipedia_url');
    if (b.start) fields.push('start_date');

    const qid = extractQID(b.person.value);
    const birthYear = b.dob ? new Date(b.dob.value).getFullYear() : undefined;

    return {
      name: b.personLabel.value,
      role: b.positionLabel.value,
      party: b.partyLabel?.value,
      birth_year: birthYear,
      wikidata_id: qid,
      photo_url: b.image?.value,
      wikipedia_url: b.article?.value,
      start_date: b.start?.value?.slice(0, 10),
      source: {
        ...makeSource(fields),
        source_url: `https://www.wikidata.org/wiki/${qid}`,
      },
    };
  });

  for (const p of people) {
    log.dim(`  ${p.name} — ${p.role} (${p.wikidata_id})`);
  }

  log.success(`Wikidata: found ${people.length} people`);
  return people;
}
