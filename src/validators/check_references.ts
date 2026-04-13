import { readCSV } from '../shared/csv_reader.js';
import { log } from '../shared/logger.js';

interface ReferenceError {
  file: string;
  row: number;
  field: string;
  slug: string;
}

interface ReferenceReport {
  valid: boolean;
  errors: ReferenceError[];
}

export async function checkReferences(
  stakeholderFiles: string[],
  organizationFiles: string[],
  affiliationFiles: string[],
  relationFiles: string[]
): Promise<ReferenceReport> {
  const stakeholderSlugs = new Set<string>();
  const orgSlugs = new Set<string>();
  const errors: ReferenceError[] = [];

  // Collect all known slugs
  for (const file of organizationFiles) {
    const rows = await readCSV(file);
    for (const row of rows) {
      if (row['slug']) orgSlugs.add(row['slug'] as string);
    }
  }

  for (const file of stakeholderFiles) {
    const rows = await readCSV(file);
    for (const row of rows) {
      if (row['slug']) stakeholderSlugs.add(row['slug'] as string);
    }
  }

  // Check stakeholder references to organizations
  for (const file of stakeholderFiles) {
    const rows = await readCSV(file);
    rows.forEach((row, i) => {
      const orgSlug = row['current_organization_slug'] as string | null;
      if (orgSlug && !orgSlugs.has(orgSlug)) {
        errors.push({ file, row: i + 1, field: 'current_organization_slug', slug: orgSlug });
      }
      const partySlug = row['primary_party_slug'] as string | null;
      if (partySlug && !orgSlugs.has(partySlug)) {
        errors.push({ file, row: i + 1, field: 'primary_party_slug', slug: partySlug });
      }
    });
  }

  // Check affiliation references
  for (const file of affiliationFiles) {
    const rows = await readCSV(file);
    rows.forEach((row, i) => {
      const stk = row['stakeholder_slug'] as string;
      if (stk && !stakeholderSlugs.has(stk)) {
        errors.push({ file, row: i + 1, field: 'stakeholder_slug', slug: stk });
      }
      const org = row['organization_slug'] as string;
      if (org && !orgSlugs.has(org)) {
        errors.push({ file, row: i + 1, field: 'organization_slug', slug: org });
      }
    });
  }

  // Check relation references
  for (const file of relationFiles) {
    const rows = await readCSV(file);
    rows.forEach((row, i) => {
      const a = row['stakeholder_a_slug'] as string;
      if (a && !stakeholderSlugs.has(a)) {
        errors.push({ file, row: i + 1, field: 'stakeholder_a_slug', slug: a });
      }
      const b = row['stakeholder_b_slug'] as string;
      if (b && !stakeholderSlugs.has(b)) {
        errors.push({ file, row: i + 1, field: 'stakeholder_b_slug', slug: b });
      }
    });
  }

  // Check parent_organization_slug
  for (const file of organizationFiles) {
    const rows = await readCSV(file);
    rows.forEach((row, i) => {
      const parent = row['parent_organization_slug'] as string | null;
      if (parent && !orgSlugs.has(parent)) {
        errors.push({ file, row: i + 1, field: 'parent_organization_slug', slug: parent });
      }
    });
  }

  if (errors.length === 0) {
    log.success('All references are valid');
  } else {
    log.error(`Found ${errors.length} broken references:`);
    for (const err of errors) {
      log.dim(`  ${err.file} row ${err.row}: ${err.field} = "${err.slug}" not found`);
    }
  }

  return { valid: errors.length === 0, errors };
}
