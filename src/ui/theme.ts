import chalk from 'chalk';

/** Terminal-safe ANSI / 256-color palette (no hex or 24-bit truecolor). */
export const theme = {
  /** Command names in help rows (terminal-safe bright yellow). */
  primary: (text: string) => chalk.yellowBright(text),
  muted: (text: string) => chalk.gray(text),
  warning: (text: string) => chalk.yellow(text),
  /** Light baby blue for section headers (chalk blueBright, ANSI bright blue). */
  heading: (text: string) => chalk.bold(chalk.blueBright(text)),
};
