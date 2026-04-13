import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../../shared/http_fetcher.js';
import { log } from '../../../shared/logger.js';
import type { RawPerson, SourceTag } from '../types.js';

const BASE_URL = 'https://www.portugal.gov.pt';
const GOV_PATH = '/pt/gc25';
const TODAY = new Date().toISOString().slice(0, 10);

/**
 * Words/patterns that indicate a non-person entry (section title, role label, etc.)
 */
const NON_PERSON_PATTERNS = [
  /^secretári[oa]s?\s+de\s+estado$/i,
  /^biografia$/i,
  /^ver\s+mais$/i,
  /^intervenção/i,
  /^ministr[oa]/i,
  /^primeiro[- ]ministro$/i,
  /^adjunto/i,
  /^presidência/i,
  /^planeamento/i,
  /^administração/i,
  /^economia$/i,
  /^digitalização$/i,
  /^simplificação$/i,
  /^mobilidade$/i,
  /^infraestruturas$/i,
  /^justiça$/i,
  /^saúde$/i,
  /^energia$/i,
  /^ambiente$/i,
  /^educação$/i,
  /^cultura$/i,
  /^desporto$/i,
  /^trabalho$/i,
  /^defesa/i,
  /^proteção/i,
  /^turismo/i,
  /^florestas$/i,
  /^agricultura$/i,
  /^pescas/i,
  /^comunidades/i,
  /^assuntos/i,
  /^negócios/i,
  /^habitação$/i,
  /^ensino/i,
  /^ciência/i,
  /^segurança/i,
  /^ação\s+social/i,
  /^política/i,
  /^tesouro/i,
  /^orçamento$/i,
  /^juventude/i,
  /^igualdade$/i,
  /^mar$/i,
];

function looksLikePersonName(text: string): boolean {
  if (text.length < 5 || text.length > 80) return false;
  if (NON_PERSON_PATTERNS.some((p) => p.test(text))) return false;

  // A person name typically has at least 2 words, each starting with uppercase
  const words = text.split(/\s+/);
  if (words.length < 2) return false;

  // At least first and last word should start uppercase (ignoring particles)
  const particles = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
  const significantWords = words.filter((w) => !particles.has(w.toLowerCase()));
  if (significantWords.length < 2) return false;

  return significantWords.every((w) => /^[A-ZÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇÑ]/.test(w));
}

function makeSource(url: string, fields: string[]): SourceTag {
  return {
    source_name: 'portugal.gov.pt',
    source_url: url,
    accessed_at: TODAY,
    fields_provided: fields,
    confidence: 'high',
  };
}

/**
 * Parse the government composition page for ministry areas.
 */
async function getMinistryAreas(): Promise<{ name: string; slug: string }[]> {
  const url = `${BASE_URL}${GOV_PATH}/governo/composicao`;
  log.info(`Fetching composition page: ${url}`);
  const html = await fetchWithRetry(url);
  const $ = cheerio.load(html);

  const areas: { name: string; slug: string }[] = [];
  const seen = new Set<string>();

  $('a[href*="/area-de-governo/"]').each((_, el) => {
    const href = $(el).attr('href') ?? '';
    const match = href.match(/area-de-governo\/([^/?#]+)/);
    if (!match) return;
    const slug = match[1];
    if (seen.has(slug)) return;
    seen.add(slug);

    const text = $(el).text().trim();
    if (text.length >= 3) {
      areas.push({ name: text, slug });
    }
  });

  log.info(`Found ${areas.length} ministry areas`);
  return areas;
}

/**
 * Parse a minister page: extract name from h2 and bio from text-bio.
 */
async function parseMinisterPage(areaSlug: string, areaName: string): Promise<RawPerson | null> {
  const url = `${BASE_URL}${GOV_PATH}/area-de-governo/${areaSlug}/ministro`;
  try {
    const html = await fetchWithRetry(url, { retries: 2 });
    const $ = cheerio.load(html);

    // The minister's name is in h2 inside the content area
    let name = '';
    $('h2').each((_, el) => {
      const text = $(el).text().trim();
      if (looksLikePersonName(text)) {
        name = text;
        return false; // break
      }
    });

    if (!name) {
      // Fallback: try the page title
      const title = $('title').text().trim();
      const titleParts = title.split('|').map((s) => s.trim());
      if (titleParts.length > 0 && looksLikePersonName(titleParts[0])) {
        name = titleParts[0];
      }
    }

    if (!name) return null;

    const role = $('h3').first().text().trim() || `Ministro/a — ${areaName}`;
    const bio = $('#biografia .text-bio, .text-bio').text().trim().slice(0, 480) || null;

    const imgEl = $('#imageMinist img, .foto-ministro img, .imagem-membro img');
    let photoUrl: string | undefined;
    const src = imgEl.attr('src');
    if (src) {
      photoUrl = src.startsWith('http') ? src : `${BASE_URL}${src}`;
    }

    const fields = ['name', 'role'];
    if (bio) fields.push('bio_summary');
    if (photoUrl) fields.push('photo_url');

    return {
      name,
      role,
      ministry: areaName,
      photo_url: photoUrl,
      bio_summary: bio || undefined,
      source: makeSource(url, fields),
    };
  } catch {
    return null;
  }
}

/**
 * Parse a secretaries-of-state page: find person names in the page.
 */
async function parseSecretariesPage(areaSlug: string, areaName: string): Promise<RawPerson[]> {
  const url = `${BASE_URL}${GOV_PATH}/area-de-governo/${areaSlug}/secretarios-de-estado`;
  try {
    const html = await fetchWithRetry(url, { retries: 2 });
    const $ = cheerio.load(html);
    const people: RawPerson[] = [];
    const seenNames = new Set<string>();

    // Strategy: scan all text nodes that look like person names
    // First try structured cards with links to individual SE pages
    $('a').each((_, el) => {
      const text = $(el).text().trim();
      const href = $(el).attr('href') ?? '';

      if (
        looksLikePersonName(text) &&
        !seenNames.has(text.toLowerCase()) &&
        (href.includes('secretario') || href.includes('secretaria') || href.includes('?'))
      ) {
        seenNames.add(text.toLowerCase());

        // Try to find the role nearby
        const parent = $(el).parent();
        let role = '';
        parent.find('h3, h4, p').each((_, roleEl) => {
          const roleText = $(roleEl).text().trim();
          if (roleText.toLowerCase().includes('secretári')) {
            role = roleText;
            return false;
          }
        });

        people.push({
          name: text,
          role: role || 'Secretario/a de Estado',
          ministry: areaName,
          source: makeSource(url, ['name', 'role']),
        });
      }
    });

    // Also scan h2/h3 for person names followed by role text
    if (people.length === 0) {
      $('h2, h3').each((_, el) => {
        const text = $(el).text().trim();
        if (looksLikePersonName(text) && !seenNames.has(text.toLowerCase())) {
          seenNames.add(text.toLowerCase());
          people.push({
            name: text,
            role: 'Secretario/a de Estado',
            ministry: areaName,
            source: makeSource(url, ['name', 'role']),
          });
        }
      });
    }

    return people;
  } catch {
    return [];
  }
}

/**
 * Main entry: scrape portugal.gov.pt for all government members.
 */
export async function parsePortugalGov(): Promise<RawPerson[]> {
  log.heading('Camada 1: portugal.gov.pt');

  const people: RawPerson[] = [];
  const areas = await getMinistryAreas();

  for (const area of areas) {
    const minister = await parseMinisterPage(area.slug, area.name);
    if (minister) {
      people.push(minister);
      log.dim(`  Minister: ${minister.name} (${minister.role})`);
    }

    const secretaries = await parseSecretariesPage(area.slug, area.name);
    for (const se of secretaries) {
      people.push(se);
      log.dim(`  SE: ${se.name}`);
    }
  }

  // PM page
  try {
    const pmUrl = `${BASE_URL}${GOV_PATH}/primeiro-ministro`;
    const html = await fetchWithRetry(pmUrl);
    const $ = cheerio.load(html);
    let pmName = '';
    $('h2').each((_, el) => {
      const text = $(el).text().trim();
      if (looksLikePersonName(text)) {
        pmName = text;
        return false;
      }
    });
    if (pmName) {
      const bio = $('.text-bio').text().trim().slice(0, 480) || null;
      people.push({
        name: pmName,
        role: 'Primeiro-Ministro',
        bio_summary: bio || undefined,
        source: makeSource(pmUrl, ['name', 'role', ...(bio ? ['bio_summary'] : [])]),
      });
      log.dim(`  PM: ${pmName}`);
    }
  } catch (err) {
    log.warn(`Failed PM page: ${err instanceof Error ? err.message : err}`);
  }

  log.success(`portugal.gov.pt: found ${people.length} people`);
  return people;
}
