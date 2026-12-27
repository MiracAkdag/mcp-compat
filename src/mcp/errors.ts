export class CaptureError extends Error {
  readonly stderrTail: string | undefined;

  constructor(message: string, stderrTail?: string) {
    super(message);
    this.name = "CaptureError";
    this.stderrTail = stderrTail;
  }
}

export const STDIO_STDOUT_LIMIT_BYTES = 1_048_576;
export const HTTP_BODY_LIMIT_BYTES = 2_097_152;
