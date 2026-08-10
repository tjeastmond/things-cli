import { printHelpOutput } from './help-output.ts';
import { formatSubcommandHelp, type SubcommandHelpProps } from '../ui/help.ts';

export function printSubcommandHelp(def: SubcommandHelpProps): void {
  printHelpOutput(formatSubcommandHelp(def));
}
