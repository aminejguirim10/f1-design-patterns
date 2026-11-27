import { RaceEvent } from "../types";
import { RaceEventBus } from "../singleton/race-event-bus";

// Observer informe les composants abonnés lorsqu'un événement est publié.

// Permet aux composants du projet de recevoir les événements de course.
export interface RaceObserverInterface {
  update(event: RaceEvent): void;
}

export class RaceObserver implements RaceObserverInterface {
  private unsubscribe: (() => void) | null = null;

  public observe(listener: (event: RaceEvent) => void): void {
    this.disconnect();
    this.unsubscribe = RaceEventBus.getInstance().subscribe(listener);
  }

  public update(event: RaceEvent): void {}

  public disconnect(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }
}
