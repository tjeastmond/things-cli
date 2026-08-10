export interface OpenOptions {
  dryRun: boolean;
  /** When true (default), use `open -g` so Things stays in the background. */
  background?: boolean;
}

export function buildOpenCommand(url: string, options: Pick<OpenOptions, 'background'>): string[] {
  if (options.background !== false) {
    return ['open', '-g', url];
  }
  return ['open', url];
}

export async function openThingsUrl(url: string, options: OpenOptions): Promise<boolean> {
  if (options.dryRun) {
    return false;
  }

  const proc = Bun.spawn(buildOpenCommand(url, options), {
    stdout: 'inherit',
    stderr: 'inherit',
  });

  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(`Failed to open URL (exit code ${exitCode})`);
  }

  return true;
}
