import type { ParsedArgs } from '../cli/parser.ts';
import type { OutputContext } from '../cli/output.ts';
import { printError, printInfo } from '../cli/output.ts';
import { EXIT_USAGE } from '../cli/exit-codes.ts';
import { hasAuthToken, resolveAuthToken, setAuthToken } from '../config/store.ts';
import { printSubcommandHelp } from './shared.ts';

const CONFIG_SUBCOMMANDS = ['set-token', 'show'] as const;
type ConfigSubcommand = (typeof CONFIG_SUBCOMMANDS)[number];

function isConfigSubcommand(value: string): value is ConfigSubcommand {
  return (CONFIG_SUBCOMMANDS as readonly string[]).includes(value);
}

const CONFIG_HELP = {
  description: 'Manage Things CLI configuration.',
  subcommands: [
    { name: 'set-token <token>', description: 'Store auth token in ~/.config/things/config.json' },
    { name: 'show', description: 'Show whether auth token is configured (never prints value)' },
  ],
  notes: ['Token source in Things: Settings → General → Enable Things URLs → Manage'],
  examples: ['things config set-token <token>', 'things config show'],
} as const;

export async function runConfig(ctx: OutputContext, parsed: ParsedArgs): Promise<number> {
  if (parsed.global.help || !parsed.subcommand) {
    printSubcommandHelp(CONFIG_HELP);
    return 0;
  }

  if (!isConfigSubcommand(parsed.subcommand)) {
    printError(ctx, {
      error: 'unknown_subcommand',
      message: `Unknown config subcommand: ${parsed.subcommand}`,
      example: 'things config show',
    });
    return EXIT_USAGE;
  }

  switch (parsed.subcommand) {
    case 'set-token': {
      const token = parsed.positional[0] ?? parsed.flags.token;
      if (!token) {
        printError(ctx, {
          error: 'missing_required_arg',
          message: 'Token argument required for config set-token',
          example: 'things config set-token <token>',
        });
        return EXIT_USAGE;
      }
      await setAuthToken(token);
      printInfo(ctx, 'Auth token saved to ~/.config/things/config.json');
      return 0;
    }
    case 'show': {
      const fromFlag = parsed.global.authToken;
      const fromEnv = process.env.THINGS_AUTH_TOKEN;
      const fromFile = await hasAuthToken();

      if (ctx.json) {
        console.log(
          JSON.stringify({
            ok: true,
            sources: {
              flag: Boolean(fromFlag),
              env: Boolean(fromEnv),
              file: fromFile,
            },
            configured: Boolean(fromFlag || fromEnv || (await resolveAuthToken())),
          }),
        );
        return 0;
      }

      console.log('Auth token sources:');
      console.log(`  --auth-token flag: ${fromFlag ? 'set' : 'not set'}`);
      console.log(`  THINGS_AUTH_TOKEN env: ${fromEnv ? 'set' : 'not set'}`);
      console.log(`  ~/.config/things/config.json: ${fromFile ? 'set' : 'not set'}`);
      return 0;
    }
  }
}
