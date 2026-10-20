/** One entry of the game message log. */
export interface LogEntry {
  readonly id: string;
  readonly text: string;
  /** Marks blocking situations (open auction / escalated debt — D13, A2). */
  readonly blocking?: boolean;
}
