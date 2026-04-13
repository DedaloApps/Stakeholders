import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Command } from 'commander';
import { log } from '../shared/logger.js';
import { validateCSVFile, detectSchema } from '../validators/validate_csv.js';
import { checkDuplicates } from '../validators/check_duplicates.js';
import { checkReferences } from '../validators/check_references.js';

const DATA_DIR = resolve(import.meta.dirname ?? '.', '../../data');

const program = new Command();

program
  .name('validate')
  .description('Validate CSV data files')
  .argument('[category]', 'Optional: only validate files matching this category')
  .action(async (category?: string) => {
    log.heading('CSV Validation');

    const allFiles = (await readdir(DATA_DIR)).filter((f) => f.endsWith('.csv'));
    const files = category
      ? allFiles.filter((f) => f.includes(category))
      : allFiles;

    if (files.length === 0) {
      log.warn('No CSV files found to validate');
      process.exit(0);
    }

    let hasErrors = false;

    // Step 1: Schema validation
    log.heading('Schema Validation');
    for (const file of files) {
      const schema = detectSchema(file);
      if (!schema) {
        log.warn(`Cannot detect schema for ${file}, skipping`);
        continue;
      }
      const result = await validateCSVFile(resolve(DATA_DIR, file), schema);
      if (!result.valid) hasErrors = true;
    }

    // Step 2: Duplicate check (stakeholder files only)
    log.heading('Duplicate Check');
    const stakeholderFiles = files
      .filter((f) => f.includes('stakeholder'))
      .map((f) => resolve(DATA_DIR, f));
    if (stakeholderFiles.length > 0) {
      const dupResult = await checkDuplicates(stakeholderFiles);
      if (!dupResult.valid) hasErrors = true;
    } else {
      log.dim('No stakeholder files to check for duplicates');
    }

    // Step 3: Reference integrity
    log.heading('Reference Integrity');
    const orgFiles = files.filter((f) => f.includes('organization')).map((f) => resolve(DATA_DIR, f));
    const stkFiles = files.filter((f) => f.includes('stakeholder')).map((f) => resolve(DATA_DIR, f));
    const affFiles = files.filter((f) => f.includes('affiliation')).map((f) => resolve(DATA_DIR, f));
    const relFiles = files.filter((f) => f.includes('relation')).map((f) => resolve(DATA_DIR, f));

    if (orgFiles.length > 0 || stkFiles.length > 0) {
      const refResult = await checkReferences(stkFiles, orgFiles, affFiles, relFiles);
      if (!refResult.valid) hasErrors = true;
    } else {
      log.dim('No files to check references');
    }

    // Final verdict
    log.heading('Result');
    if (hasErrors) {
      log.error('Validation FAILED');
      process.exit(1);
    } else {
      log.success('All validations passed!');
    }
  });

program.parse();
