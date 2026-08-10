export interface SuccessOutput {
  ok: true;
  command: string;
  url: string;
  /** URL was dispatched to Things (not whether the app was foregrounded). */
  opened: boolean;
  /** When true, Things was opened in the background via `open -g`. */
  background?: boolean;
}

export interface ErrorOutput {
  ok: false;
  error: string;
  message: string;
  example?: string;
}

export type JsonOutput = SuccessOutput | ErrorOutput;

export interface OutputContext {
  json: boolean;
}

export function printSuccess(ctx: OutputContext, data: Omit<SuccessOutput, 'ok'>): void {
  if (ctx.json) {
    console.log(JSON.stringify({ ok: true, ...data }));
    return;
  }

  if (data.background) {
    console.log(`Sent to Things: ${data.command}`);
  } else {
    console.log(`Command: ${data.command}`);
  }
  console.log(`URL: ${data.url}`);
  const action = data.background ? 'Dispatched' : 'Opened';
  console.log(`${action}: ${data.opened ? 'yes' : 'no'}`);
}

export function printError(ctx: OutputContext, error: Omit<ErrorOutput, 'ok'>): void {
  if (ctx.json) {
    console.log(JSON.stringify({ ok: false, ...error }));
    return;
  }

  console.error(`Error: ${error.message}`);
  if (error.example) {
    console.error(`Example: ${error.example}`);
  }
}

export function printInfo(ctx: OutputContext, message: string): void {
  if (ctx.json) {
    console.log(JSON.stringify({ ok: true, message }));
    return;
  }
  console.log(message);
}
