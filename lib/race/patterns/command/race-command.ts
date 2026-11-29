import { Driver, Tyre, RaceStatus } from "../types";
import { raceDirector } from "../state/race-state";
import { RaceEventBus } from "../singleton/race-event-bus";

// Command transforme une action en objet pour pouvoir l'exécuter et l'annuler.

// Regroupe les actions de course pour les exécuter, les annuler et garder leur historique.
export interface RaceCommand {
  execute(): void;
  undo(): void;
  describe(): string;
}

export class PitStopCommand implements RaceCommand {
  private previousTire: Tyre;
  private previousTireAge: number;

  constructor(
    private driver: Driver,
    private newTire: Tyre,
    private announce: (msg: string) => void,
  ) {
    this.previousTire = driver.tire;
    this.previousTireAge = driver.tireAge;
  }

  execute(): void {
    this.previousTire = this.driver.tire;
    this.previousTireAge = this.driver.tireAge;
    this.driver.tire = this.newTire;
    this.driver.tireAge = 0;
    this.driver.pitting = true;
    this.announce(
      `BOX, BOX · Pneus ${this.newTire} neufs installés sur la monoplace de ${this.driver.name}`,
    );
    RaceEventBus.getInstance().publish({
      type: "race:pit",
      driverId: this.driver.id,
      tire: this.newTire,
    });
  }

  undo(): void {
    this.driver.tire = this.previousTire;
    this.driver.tireAge = this.previousTireAge;
    this.driver.pitting = false;
    this.announce(
      `ANNULATION PIT STOP · Retour aux pneus ${this.previousTire}`,
    );
  }

  describe(): string {
    return `Pit Stop : ${this.driver.name} -> Pneus ${this.newTire}`;
  }
}

export class ChangeFlagCommand implements RaceCommand {
  private previousState: RaceStatus;

  constructor(private nextState: RaceStatus) {
    this.previousState = raceDirector.status;
  }

  execute(): void {
    this.previousState = raceDirector.status;
    raceDirector.transition(this.nextState);
  }

  undo(): void {
    raceDirector.transition(this.previousState);
  }

  describe(): string {
    return `Ordre Direction Course : Passer de ${this.previousState} à ${this.nextState}`;
  }
}

export class RaceCommandInvoker {
  private history: RaceCommand[] = [];

  run(command: RaceCommand): void {
    command.execute();
    this.history.push(command);
  }

  undoLast(): RaceCommand | null {
    const cmd = this.history.pop();
    if (cmd) {
      cmd.undo();
      return cmd;
    }
    return null;
  }

  getHistory(): RaceCommand[] {
    return [...this.history];
  }
}
