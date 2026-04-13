import { log } from '../../../shared/logger.js';
import type { PressValidation } from '../types.js';

interface PublicoResult {
  titulo: string;
  descricao: string;
  fullUrl: string;
  data: string;
}

interface EcoPost {
  title: { rendered: string };
  link: string;
  date: string;
  excerpt: { rendered: string };
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, ' ').replace(/\s+/g, ' ').trim();
}

function checkRoleInSnippet(snippet: string, role: string): boolean | null {
  if (!snippet || !role) return null;
  const lower = snippet.toLowerCase();
  const roleLower = role.toLowerCase();

  // Check for role-related keywords
  if (roleLower.includes('ministro') || roleLower.includes('ministra')) {
    return lower.includes('ministr');
  }
  if (roleLower.includes('secretári') || roleLower.includes('secretari')) {
    return lower.includes('secretári') || lower.includes('secretari');
  }
  if (roleLower.includes('primeiro-ministro')) {
    return lower.includes('primeiro-ministro') || lower.includes('pm');
  }
  return null;
}

/**
 * Search publico.pt for articles mentioning a person.
 */
async function searchPublico(name: string, role: string): Promise<PressValidation | null> {
  try {
    const url = `https://www.publico.pt/api/search?query=${encodeURIComponent(name)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'DedaloStakeholders/1.0 (https://github.com/DedaloApps/Stakeholders)',
      },
    });

    if (!response.ok) return null;

    const results = (await response.json()) as PublicoResult[];
    if (!results || results.length === 0) {
      return {
        person_name: name,
        source_name: 'publico.pt',
        source_url: url,
        found: false,
        snippet: null,
        confirms_role: null,
        article_date: null,
      };
    }

    const top = results[0];
    const snippet = top.descricao || top.titulo;

    return {
      person_name: name,
      source_name: 'publico.pt',
      source_url: top.fullUrl || url,
      found: true,
      snippet: snippet.slice(0, 300),
      confirms_role: checkRoleInSnippet(snippet, role),
      article_date: top.data ? new Date(top.data).toISOString().slice(0, 10) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Search eco.sapo.pt for articles mentioning a person.
 */
async function searchEco(name: string, role: string): Promise<PressValidation | null> {
  try {
    const url = `https://eco.sapo.pt/wp-json/wp/v2/posts?search=${encodeURIComponent(name)}&per_page=3`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'DedaloStakeholders/1.0 (https://github.com/DedaloApps/Stakeholders)',
      },
    });

    if (!response.ok) return null;

    const posts = (await response.json()) as EcoPost[];
    if (!posts || posts.length === 0) {
      return {
        person_name: name,
        source_name: 'eco.sapo.pt',
        source_url: url,
        found: false,
        snippet: null,
        confirms_role: null,
        article_date: null,
      };
    }

    const top = posts[0];
    const snippet = stripHtml(top.excerpt.rendered);

    return {
      person_name: name,
      source_name: 'eco.sapo.pt',
      source_url: top.link || url,
      found: true,
      snippet: snippet.slice(0, 300),
      confirms_role: checkRoleInSnippet(snippet, role),
      article_date: top.date ? top.date.slice(0, 10) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Validate a person's role against press sources.
 * Returns validations from publico.pt and eco.sapo.pt.
 */
export async function validateWithPress(
  name: string,
  role: string
): Promise<PressValidation[]> {
  const results: PressValidation[] = [];

  // Rate limit: space requests
  const publico = await searchPublico(name, role);
  if (publico) results.push(publico);

  await new Promise((r) => setTimeout(r, 1500));

  const eco = await searchEco(name, role);
  if (eco) results.push(eco);

  return results;
}

/**
 * Batch validate all people against press. Rate-limited.
 */
export async function batchValidatePress(
  people: { name: string; role: string }[]
): Promise<PressValidation[]> {
  log.heading('Camada 3: Validacao Imprensa');
  log.info(`Validating ${people.length} people against publico.pt and eco.sapo.pt`);

  const allResults: PressValidation[] = [];
  let confirmedCount = 0;

  for (const person of people) {
    const validations = await validateWithPress(person.name, person.role);
    allResults.push(...validations);

    const confirmed = validations.some((v) => v.found && v.confirms_role);
    if (confirmed) confirmedCount++;

    log.dim(`  ${person.name}: ${validations.filter((v) => v.found).length} press hits`);

    // Rate limit between people
    await new Promise((r) => setTimeout(r, 2000));
  }

  log.success(`Press validation: ${confirmedCount}/${people.length} confirmed by press`);
  return allResults;
}
