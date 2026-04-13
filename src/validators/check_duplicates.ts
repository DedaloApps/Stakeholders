import { readCSV } from '../shared/csv_reader.js';
import { log } from '../shared/logger.js';

interface DuplicateReport {
  valid: boolean;
  duplicates: { slug: string; files: string[] }[];
}

export async function checkDuplicates(files: string[]): Promise<DuplicateReport> {
  const slugMap = new Map<string, string[]>();

  for (const file of files) {
    const rows = await readCSV(file);
    for (const row of rows) {
      const slug = (row['slug'] ?? row['stakeholder_slug'] ?? row['stakeholder_a_slug']) as string | undefined;
      if (!slug) continue;

      const existing = slugMap.get(slug) ?? [];
      existing.push(file);
      slugMap.set(slug, existing);
    }
  }

  const duplicates: DuplicateReport['duplicates'] = [];

  for (const [slug, fileList] of slugMap) {
    const unique = [...new Set(fileList)];
    if (unique.length > 1) {
      duplicates.push({ slug, files: unique });
    }
  }

  if (duplicates.length === 0) {
    log.success(`No duplicate slugs found across ${files.length} files`);
  } else {
    log.error(`Found ${duplicates.length} duplicate slugs:`);
    for (const dup of duplicates) {
      log.dim(`  "${dup.slug}" appears in: ${dup.files.join(', ')}`);
    }
  }

  return { valid: duplicates.length === 0, duplicates };
}
