import { Command } from 'commander';
import { exportToJSON } from '../exporters/export_to_json.js';
import { log } from '../shared/logger.js';

const program = new Command();

program
  .name('export')
  .description('Export all CSV data to consolidated JSON')
  .option('-o, --output <path>', 'Custom output path for the JSON file')
  .action(async (opts: { output?: string }) => {
    try {
      await exportToJSON(opts.output);
    } catch (err) {
      log.error(`Export failed: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    }
  });

program.parse();
