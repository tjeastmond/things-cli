export interface CreatedItemOutput {
  id: string;
  title: string;
  type: 'todo' | 'project';
}

export type IdCaptureStatus = 'failed' | 'partial';

export interface SuccessOutput {
  ok: true;
  command: string;
  url: string;
  /** URL was dispatched to Things (not whether the app was foregrounded). */
  opened: boolean;
  /** When true, Things was opened in the background via `open -g`. */
  background?: boolean;
  /** Created items when IDs were resolved from the Things database. */
  items?: CreatedItemOutput[];
  /** Whether created items were saved to ~/.config/things/history.json. */
  saved?: boolean;
  /** Set when post-create ID resolution did not match all expected items. */
  idCapture?: IdCaptureStatus;
}

export type SuccessPrintData = Omit<SuccessOutput, 'ok'> & {
  /** Expected create count when idCapture is partial (human output only). */
  idCaptureExpected?: number;
};

export function resolveIdCaptureStatus(expected: number, matched: number): IdCaptureStatus | undefined {
  if (expected === 0) {
    return undefined;
  }
  if (matched === 0) {
    return 'failed';
  }
  if (matched < expected) {
    return 'partial';
  }
  return undefined;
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

export function printSuccess(ctx: OutputContext, data: SuccessPrintData): void {
  const { idCaptureExpected, ...output } = data;
  if (ctx.json) {
    console.log(JSON.stringify({ ok: true, ...output }));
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
  if (data.items && data.items.length > 0) {
    for (const item of data.items) {
      console.log(`Created: ${item.title} (${item.id})`);
    }
  }
  if (data.idCapture === 'failed') {
    console.log('ID capture: no match');
  } else if (data.idCapture === 'partial' && data.items && idCaptureExpected !== undefined) {
    console.log(`ID capture: partial (${data.items.length}/${idCaptureExpected})`);
  }
  if (data.saved) {
    console.log('Saved to history: yes');
  }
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
