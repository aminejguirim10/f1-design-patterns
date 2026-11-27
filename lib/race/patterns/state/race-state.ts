import { RaceStatus } from "../types";
import { RaceEventBus } from "../singleton/race-event-bus";

// State adapte le comportement d'un objet selon son état courant.

// Définit les règles appliquées selon le drapeau actif pendant la course.
export interface RaceState {
  readonly status: RaceStatus;
  readonly name: string;
  readonly flagColor: string;
  getMaxSpeed(basePace: number): number;
  isDRSAllowed(): boolean;
  isOvertakingAllowed(): boolean;
  executeAction(director: RaceDirector): void;
  transition(director: RaceDirector, next: RaceStatus): void;
}

export class GreenFlagState implements RaceState {
  readonly status = "green" as const;
  readonly name = "Drapeau Vert (Course Ouverte)";
  readonly flagColor = "#22c55e";

  getMaxSpeed(basePace: number): number {
    return 335 + (basePace - 90);
  }

  isDRSAllowed(): boolean {
    return true;
  }

  isOvertakingAllowed(): boolean {
    return true;
  }

  executeAction(director: RaceDirector): void {
    RaceEventBus.getInstance().publish({
      type: "race:status",
      status: this.status,
      reason: "Piste claire · Rythme maximal et dépassements autorisés",
    });
  }

  transition(director: RaceDirector, next: RaceStatus): void {
    director.setState(createStateFor(next));
  }
}

export class SafetyCarState implements RaceState {
  readonly status = "safety-car" as const;
  readonly name = "Voiture de Sécurité (Safety Car)";
  readonly flagColor = "#eab308";

  getMaxSpeed(): number {
    return 110;
  }

  isDRSAllowed(): boolean {
    return false;
  }

  isOvertakingAllowed(): boolean {
    return false;
  }

  executeAction(director: RaceDirector): void {
    RaceEventBus.getInstance().publish({
      type: "race:status",
      status: this.status,
      reason:
        "Danger sur la piste · Vitesse neutralisée à 110 km/h · Dépassements interdits",
    });
  }

  transition(director: RaceDirector, next: RaceStatus): void {
    director.setState(createStateFor(next));
  }
}

export class VirtualSafetyCarState implements RaceState {
  readonly status = "virtual-safety-car" as const;
  readonly name = "Voiture de Sécurité Virtuelle (VSC)";
  readonly flagColor = "#f59e0b";

  getMaxSpeed(): number {
    return 155;
  }

  isDRSAllowed(): boolean {
    return false;
  }

  isOvertakingAllowed(): boolean {
    return false;
  }

  executeAction(director: RaceDirector): void {
    RaceEventBus.getInstance().publish({
      type: "race:status",
      status: this.status,
      reason: "VSC déployée · Respectez le temps delta obligatoire de 155 km/h",
    });
  }

  transition(director: RaceDirector, next: RaceStatus): void {
    director.setState(createStateFor(next));
  }
}

export class RedFlagState implements RaceState {
  readonly status = "red-flag" as const;
  readonly name = "Drapeau Rouge (Course Suspendue)";
  readonly flagColor = "#ef4444";

  getMaxSpeed(): number {
    return 0;
  }

  isDRSAllowed(): boolean {
    return false;
  }

  isOvertakingAllowed(): boolean {
    return false;
  }

  executeAction(director: RaceDirector): void {
    RaceEventBus.getInstance().publish({
      type: "race:status",
      status: this.status,
      reason: "Course suspendue · Retournez tous aux stands à vitesse réduite",
    });
  }

  transition(director: RaceDirector, next: RaceStatus): void {
    director.setState(createStateFor(next));
  }
}

export class FinishedState implements RaceState {
  readonly status = "finished" as const;
  readonly name = "Drapeau à Damier (Course Terminée)";
  readonly flagColor = "#ffffff";

  getMaxSpeed(): number {
    return 90;
  }

  isDRSAllowed(): boolean {
    return false;
  }

  isOvertakingAllowed(): boolean {
    return false;
  }

  executeAction(director: RaceDirector): void {
    RaceEventBus.getInstance().publish({
      type: "race:status",
      status: this.status,
      reason: "Drapeau à damier · Course officielle terminée",
    });
  }

  transition(director: RaceDirector, next: RaceStatus): void {
    if (next === "green") {
      director.setState(new GreenFlagState());
    }
  }
}

export function createStateFor(status: RaceStatus): RaceState {
  switch (status) {
    case "green":
      return new GreenFlagState();
    case "safety-car":
      return new SafetyCarState();
    case "virtual-safety-car":
      return new VirtualSafetyCarState();
    case "red-flag":
      return new RedFlagState();
    case "finished":
      return new FinishedState();
    default:
      return new GreenFlagState();
  }
}

// Le directeur applique l'état courant et conserve l'historique de ses changements.
export class RaceDirector {
  private state: RaceState = new GreenFlagState();
  private stateHistory: {
    from: RaceStatus;
    to: RaceStatus;
    timestamp: number;
  }[] = [];

  public getState(): RaceState {
    return this.state;
  }

  public get status(): RaceStatus {
    return this.state.status;
  }

  public setState(state: RaceState): void {
    const prev = this.state.status;
    this.state = state;
    this.stateHistory.push({
      from: prev,
      to: state.status,
      timestamp: Date.now(),
    });
    this.state.executeAction(this);
  }

  public transition(next: RaceStatus): void {
    this.state.transition(this, next);
  }

  public getMaxSpeed(basePace: number): number {
    return this.state.getMaxSpeed(basePace);
  }

  public isDRSAllowed(): boolean {
    return this.state.isDRSAllowed();
  }

  public isOvertakingAllowed(): boolean {
    return this.state.isOvertakingAllowed();
  }

  public getHistory() {
    return [...this.stateHistory];
  }
}

export const raceDirector = new RaceDirector();
