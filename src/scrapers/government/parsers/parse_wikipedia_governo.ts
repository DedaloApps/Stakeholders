import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../../shared/http_fetcher.js';
import { log } from '../../../shared/logger.js';
import type { RawPerson, SourceTag } from '../types.js';

const PAGE_URL = 'https://pt.wikipedia.org/wiki/XXV_Governo_Constitucional_de_Portugal';
const TODAY = new Date().toISOString().slice(0, 10);

function makeSource(fields: string[]): SourceTag {
  return {
    source_name: 'wikipedia_pt',
    source_url: PAGE_URL,
    accessed_at: TODAY,
    fields_provided: fields,
    confidence: 'medium',
  };
}

function cleanText(text: string): string {
  return text.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Parse wikitable rows handling rowspan.
 * Returns rows as arrays of cell texts, with rowspan expanded.
 */
function parseWikitable($: cheerio.CheerioAPI, table: ReturnType<cheerio.CheerioAPI>): string[][] {
  const rows: string[][] = [];
  const pending: Map<number, { text: string; remaining: number }[]> = new Map();

  table.find('tr').each((_, tr) => {
    const row: string[] = [];
    let colIdx = 0;

    // Insert pending rowspan cells
    const pendingForRow = pending.get(rows.length) ?? [];
    for (const p of pendingForRow) {
      while (row.length < colIdx) row.push('');
      row[colIdx] = p.text;
      colIdx++;
    }

    $(tr)
      .find('th, td')
      .each((_, cell) => {
        // Skip ahead if pending spans occupy this position
        while (pending.get(rows.length)?.some((_p) => row.length === colIdx)) {
          colIdx++;
        }

        const text = cleanText($(cell).text());
        const rowspan = parseInt($(cell).attr('rowspan') ?? '1', 10);

        row[colIdx] = text;

        // Register spans for future rows
        if (rowspan > 1) {
          for (let r = 1; r < rowspan; r++) {
            const futureRow = rows.length + r;
            if (!pending.has(futureRow)) pending.set(futureRow, []);
            pending.get(futureRow)!.push({ text, remaining: 0 });
          }
        }

        colIdx++;
      });

    if (row.some((c) => c.length > 0)) {
      rows.push(row);
    }
  });

  return rows;
}

/**
 * Extract wiki links from table cells to get Wikipedia article URLs.
 */
function extractWikiLinks($: cheerio.CheerioAPI, table: ReturnType<cheerio.CheerioAPI>): Map<string, string> {
  const links = new Map<string, string>();

  table.find('a[href^="/wiki/"]').each((_, el) => {
    const href = $(el).attr('href');
    const text = cleanText($(el).text());
    if (href && text && !href.includes(':') && !href.includes('Ficheiro')) {
      links.set(text, `https://pt.wikipedia.org${href}`);
    }
  });

  return links;
}

export async function parseWikipediaGoverno(): Promise<RawPerson[]> {
  log.heading('Camada 2b: Wikipedia PT — Pagina do Governo');

  const html = await fetchWithRetry(PAGE_URL);
  const $ = cheerio.load(html);
  const people: RawPerson[] = [];

  const tables = $('table.wikitable');
  log.info(`Found ${tables.length} wikitables on the page`);

  tables.each((tableIdx, tableEl) => {
    const table = $(tableEl);
    const rows = parseWikitable($, table);
    const wikiLinks = extractWikiLinks($, table);

    if (rows.length < 2) return; // Skip empty/header-only tables

    const headerRow = rows[0].map((h) => h.toLowerCase());

    // Detect table type by headers
    const isMinisterTable =
      headerRow.some((h) => h.includes('cargo')) &&
      headerRow.some((h) => h.includes('nome') || h.includes('retrato'));

    const isSeTable =
      headerRow.some((h) => h.includes('depend') || h.includes('secretári'));

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 2) continue;

      let name = '';
      let role = '';
      let party: string | undefined;
      let ministry: string | undefined;

      if (isMinisterTable) {
        // Minister table: Cargo | Retrato | Nome | Partido (2 cols) | Periodo
        const cargoIdx = headerRow.findIndex((h) => h.includes('cargo'));
        const nomeIdx = headerRow.findIndex((h) => h.includes('nome'));
        const partidoIdx = headerRow.findIndex((h) => h.includes('partido'));

        role = row[cargoIdx >= 0 ? cargoIdx : 0] ?? '';
        name = row[nomeIdx >= 0 ? nomeIdx : 2] ?? '';
        party = row[partidoIdx >= 0 ? partidoIdx : 3] ?? undefined;
      } else if (isSeTable) {
        // SE table: Dependencia | Cargo | Detentor | Periodo
        const depIdx = headerRow.findIndex((h) => h.includes('depend'));
        const cargoIdx = headerRow.findIndex((h) => h.includes('cargo'));
        const detIdx = headerRow.findIndex((h) => h.includes('detentor') || h.includes('nome'));

        ministry = row[depIdx >= 0 ? depIdx : 0] ?? undefined;
        role = row[cargoIdx >= 0 ? cargoIdx : 1] ?? '';
        name = row[detIdx >= 0 ? detIdx : 2] ?? '';
      } else {
        // Fallback: try first non-empty columns
        if (row.length >= 3) {
          role = row[0];
          name = row[2] || row[1];
        }
      }

      // Clean up
      name = name.replace(/\(.*?\)/g, '').trim();
      if (!name || name.length < 3) continue;

      // Skip header-like rows
      if (name.toLowerCase().includes('cargo') || name.toLowerCase().includes('nome')) continue;

      const fields: string[] = ['name', 'role'];
      if (party) fields.push('party');
      if (ministry) fields.push('ministry');

      const wikiUrl = wikiLinks.get(name);
      if (wikiUrl) fields.push('wikipedia_url');

      people.push({
        name,
        role,
        party,
        ministry,
        wikipedia_url: wikiUrl,
        source: makeSource(fields),
      });
    }

    log.info(`Table ${tableIdx + 1}: extracted ${people.length} people so far`);
  });

  // Deduplicate by name
  const seen = new Set<string>();
  const unique = people.filter((p) => {
    const key = p.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  for (const p of unique) {
    log.dim(`  ${p.name} — ${p.role}`);
  }

  log.success(`Wikipedia governo page: found ${unique.length} unique people`);
  return unique;
}
