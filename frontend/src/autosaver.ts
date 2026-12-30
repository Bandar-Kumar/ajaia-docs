import { ApiError, errorMessage, type DocumentChanges } from "./api";

export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "conflict";

type Save = (version: number, changes: DocumentChanges) => Promise<{ version: number }>;

/**
 * Saves edits shortly after typing stops.
 *
 * Only one request runs at a time. Each save must send the version returned by
 * the previous one, so overlapping saves would conflict with each other.
 */
export class Autosaver {
  private pending: DocumentChanges = {};
  private timer: ReturnType<typeof setTimeout> | undefined;
  private inFlight: Promise<void> | null = null;
  private stopped = false;

  constructor(
    private version: number,
    private readonly save: Save,
    private readonly onStatus: (status: SaveStatus, message?: string) => void,
    private readonly delayMs = 800,
  ) {}

  queue(changes: DocumentChanges): void {
    if (this.stopped) return;
    this.pending = { ...this.pending, ...changes };
    this.onStatus("unsaved");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  /** Save now. Resolves to true when nothing is left unsaved. */
  async flush(): Promise<boolean> {
    clearTimeout(this.timer);
    if (!this.inFlight && !this.stopped && this.hasPending()) {
      this.inFlight = this.run().finally(() => {
        this.inFlight = null;
      });
    }
    await this.inFlight;
    return !this.hasPending();
  }

  /** Drop unsaved edits and never save again. */
  discard(): void {
    clearTimeout(this.timer);
    this.stopped = true;
    this.pending = {};
  }

  private hasPending(): boolean {
    return Object.keys(this.pending).length > 0;
  }

  private async run(): Promise<void> {
    // Loop, because more edits can arrive while a save is in flight.
    while (this.hasPending()) {
      const changes = this.pending;
      this.pending = {};
      this.onStatus("saving");
      try {
        this.version = (await this.save(this.version, changes)).version;
      } catch (error) {
        if (this.stopped) return;
        // Put the edits back, letting anything typed since then win.
        this.pending = { ...changes, ...this.pending };
        if (error instanceof ApiError && error.status === 409) {
          this.stopped = true;
          clearTimeout(this.timer);
          this.onStatus("conflict");
        } else {
          this.onStatus("error", errorMessage(error));
        }
        return;
      }
    }
    this.onStatus("saved");
  }
}
