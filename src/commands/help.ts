import { printHelpOutput } from '../cli/help-output.ts';
import { formatGlobalHelp } from '../ui/help.ts';

export async function runHelp(): Promise<number> {
  printHelpOutput(formatGlobalHelp('help'));
  return 0;
}

export async function runAgents(): Promise<number> {
  printHelpOutput(formatGlobalHelp('agents'));
  return 0;
}
