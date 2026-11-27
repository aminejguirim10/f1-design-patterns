import { RaceEvent } from "../types";

// Singleton garantit une instance unique accessible depuis toute l'application.

// Fournit un bus partagé pour diffuser les événements de la course.
export class RaceEventBus {
  private static instance: RaceEventBus | null = null;
  private listeners = new Set<(event: RaceEvent) => void>();

  private constructor() {}

  public static getInstance(): RaceEventBus {
    if (!RaceEventBus.instance) {
      RaceEventBus.instance = new RaceEventBus();
    }
    return RaceEventBus.instance;
  }

  public subscribe(listener: (event: RaceEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public publish(event: RaceEvent): void {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch (err) {
        console.error("Erreur listener RaceEventBus", err);
      }
    });
  }

  public getSubscriberCount(): number {
    return this.listeners.size;
  }
}
