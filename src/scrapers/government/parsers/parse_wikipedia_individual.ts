import * as cheerio from 'cheerio';
import { fetchWithRetry } from '../../../shared/http_fetcher.js';
import { log } from '../../../shared/logger.js';
import type { SourceTag } from '../types.js';

const TODAY = new Date().toISOString().slice(0, 10);

export interface WikipediaPersonData {
  name: string;
  birth_year: number | null;
  birth_place: string | null;
  gender: 'M' | 'F' | 'other' | null;
  bio_summary: string | null;
  photo_url: string | null;
  source: SourceTag;
}

function cleanText(text: string): string {
  return text
    .replace(/\[\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBirthYear(text: string): number | null {
  // Look for patterns like "nascido(a) em 18 de fevereiro de 1968" or "(1968)"
  const match = text.match(/\b(19[3-9]\d|20[0-1]\d)\b/);
  return match ? parseInt(match[1], 10) : null;
}

function guessGender($: cheerio.CheerioAPI): 'M' | 'F' | null {
  const firstParagraph = $('#mw-content-text .mw-parser-output > p').first().text().toLowerCase();
  // Portuguese gendered words
  if (firstParagraph.match(/\b(nascida|conhecida|ela|portuguesa)\b/)) return 'F';
  if (firstParagraph.match(/\b(nascido|conhecido|ele|português)\b/)) return 'M';
  return null;
}

export async function parseWikipediaIndividual(
  wikiUrl: string,
  personName: string
): Promise<WikipediaPersonData | null> {
  try {
    const html = await fetchWithRetry(wikiUrl, { timeout: 15000, retries: 2 });
    const $ = cheerio.load(html);

    // Extract first paragraph as bio
    const firstParagraph = $('#mw-content-text .mw-parser-output > p')
      .filter((_, el) => $(el).text().trim().length > 50)
      .first();
    const bioText = cleanText(firstParagraph.text()).slice(0, 480) || null;

    // Extract birth year from infobox or first paragraph
    const infoboxBirth = $('.infobox .bday, .infobox [data-sort-value]').first().text();
    let birthYear = extractBirthYear(infoboxBirth);
    if (!birthYear && bioText) {
      birthYear = extractBirthYear(bioText);
    }

    // Extract birth place from infobox
    let birthPlace: string | null = null;
    $('th').each((_, th) => {
      const label = $(th).text().trim().toLowerCase();
      if (label.includes('nascimento') || label.includes('local')) {
        const td = $(th).next('td');
        if (td.length) {
          const place = cleanText(td.text());
          if (place && !place.match(/^\d/) && place.length < 200) {
            birthPlace = place;
          }
        }
      }
    });

    // Extract photo
    const infoboxImg = $('.infobox img[src*="upload.wikimedia"], .infobox img[src*="commons"]').first();
    let photoUrl: string | null = null;
    if (infoboxImg.length) {
      const src = infoboxImg.attr('src');
      if (src) {
        photoUrl = src.startsWith('//') ? `https:${src}` : src;
      }
    }

    const gender = guessGender($);

    const fields: string[] = [];
    if (bioText) fields.push('bio_summary');
    if (birthYear) fields.push('birth_year');
    if (birthPlace) fields.push('birth_place');
    if (photoUrl) fields.push('photo_url');
    if (gender) fields.push('gender');

    if (fields.length === 0) {
      log.dim(`  Wiki individual: ${personName} — no useful data extracted`);
      return null;
    }

    return {
      name: personName,
      birth_year: birthYear,
      birth_place: birthPlace,
      gender,
      bio_summary: bioText,
      photo_url: photoUrl,
      source: {
        source_name: 'wikipedia_pt',
        source_url: wikiUrl,
        accessed_at: TODAY,
        fields_provided: fields,
        confidence: 'medium',
      },
    };
  } catch (err) {
    log.dim(`  Wiki individual: ${personName} — fetch failed: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}
