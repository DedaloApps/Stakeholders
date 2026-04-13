import chalk from 'chalk';

const timestamp = () => new Date().toISOString().slice(11, 19);

export const log = {
  info: (msg: string) => console.log(chalk.blue(`[${timestamp()}] INFO`) + ` ${msg}`),
  success: (msg: string) => console.log(chalk.green(`[${timestamp()}] OK`) + ` ${msg}`),
  warn: (msg: string) => console.log(chalk.yellow(`[${timestamp()}] WARN`) + ` ${msg}`),
  error: (msg: string) => console.error(chalk.red(`[${timestamp()}] ERROR`) + ` ${msg}`),
  dim: (msg: string) => console.log(chalk.dim(`  ${msg}`)),
  heading: (msg: string) => console.log(chalk.bold.cyan(`\n=== ${msg} ===\n`)),
};
