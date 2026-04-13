import { Command } from 'commander';
import { log } from '../shared/logger.js';

const SCRAPERS: Record<string, () => Promise<void>> = {
  example: async () => {
    const { scrapeExample } = await import('../scrapers/_example/scrape_example.js');
    await scrapeExample();
  },
  government: async () => {
    const { scrapeGovernment } = await import('../scrapers/government/scrape_government.js');
    await scrapeGovernment();
  },
};

const program = new Command();

program
  .name('scrape')
  .description('Run a stakeholder data scraper')
  .argument('<category>', `Scraper category (${Object.keys(SCRAPERS).join(', ')})`)
  .action(async (category: string) => {
    const scraper = SCRAPERS[category];
    if (!scraper) {
      log.error(`Unknown scraper: "${category}". Available: ${Object.keys(SCRAPERS).join(', ')}`);
      process.exit(1);
    }

    try {
      await scraper();
    } catch (err) {
      log.error(`Scraper "${category}" failed: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    }
  });

program.parse();
