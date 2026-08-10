export function normalizeHelpOutput(output: string): string {
  let result = output;
  if (!result.startsWith('\n')) {
    result = `\n${result}`;
  }
  if (!result.endsWith('\n')) {
    result = `${result}\n`;
  }
  return result;
}

export function printHelpOutput(output: string): void {
  process.stdout.write(normalizeHelpOutput(output));
}
