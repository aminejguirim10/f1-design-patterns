// Decorator ajoute des fonctionnalités à un objet sans modifier sa classe.

// Ajoute des effets qui modifient les performances d'une monoplace pendant la course.
export interface CarComponent {
  getPace(): number;
  getTopSpeedBonus(): number;
  getGripMultiplier(): number;
  getDescription(): string;
  getDecoratorNames(): string[];
}

// Représente une monoplace sans amélioration ni dommage supplémentaire.
export class BaseRaceCar implements CarComponent {
  constructor(
    private pace: number = 90,
    private team: string = "Apex F1",
  ) {}

  getPace(): number {
    return this.pace;
  }

  getTopSpeedBonus(): number {
    return 0;
  }

  getGripMultiplier(): number {
    return 1.0;
  }

  getDescription(): string {
    return `Monoplace ${this.team} (Pace base ${this.pace})`;
  }

  getDecoratorNames(): string[] {
    return ["BaseRaceCar"];
  }

  getName(): string {
    return this.team;
  }

  getPoints(): number {
    return 0;
  }

  execute(command: string): void {}

  describe(indent: number = 0): string {
    return `${" ".repeat(indent)}🏎 ${this.getDescription()}`;
  }
}

// Délègue les caractéristiques à la monoplace avant d'y ajouter un effet.
export abstract class CarDecorator implements CarComponent {
  constructor(protected wrappee: CarComponent) {}

  getPace(): number {
    return this.wrappee.getPace();
  }

  getTopSpeedBonus(): number {
    return this.wrappee.getTopSpeedBonus();
  }

  getGripMultiplier(): number {
    return this.wrappee.getGripMultiplier();
  }

  getDescription(): string {
    return this.wrappee.getDescription();
  }

  getDecoratorNames(): string[] {
    return this.wrappee.getDecoratorNames();
  }

  public getWrappee(): CarComponent {
    return this.wrappee;
  }

  getName(): string {
    return "CarDecorator";
  }

  getPoints(): number {
    return 0;
  }

  execute(command: string): void {}

  describe(indent: number = 0): string {
    return `${" ".repeat(indent)}🏎 ${this.getDescription()}`;
  }
}

// Augmente la vitesse de pointe lorsque le DRS est ouvert.
export class DRSDecorator extends CarDecorator {
  getPace(): number {
    return this.wrappee.getPace() + 0.18;
  }

  getTopSpeedBonus(): number {
    return this.wrappee.getTopSpeedBonus() + 18;
  }

  getDescription(): string {
    return `${this.wrappee.getDescription()} + [DRS Ouvert (+18 km/h)]`;
  }

  getDecoratorNames(): string[] {
    return [...this.wrappee.getDecoratorNames(), "DRSDecorator"];
  }
}

// Augmente l'adhérence et le rythme avec des pneus neufs.
export class FreshTyresDecorator extends CarDecorator {
  getPace(): number {
    return this.wrappee.getPace() + 0.12;
  }

  getGripMultiplier(): number {
    return this.wrappee.getGripMultiplier() * 1.14;
  }

  getDescription(): string {
    return `${this.wrappee.getDescription()} + [Pneus Neufs Chauffés (+14% Grip)]`;
  }

  getDecoratorNames(): string[] {
    return [...this.wrappee.getDecoratorNames(), "FreshTyresDecorator"];
  }
}

// Augmente le rythme et la vitesse grâce au boost électrique.
export class EngineBoostDecorator extends CarDecorator {
  getPace(): number {
    return this.wrappee.getPace() + 0.22;
  }

  getTopSpeedBonus(): number {
    return this.wrappee.getTopSpeedBonus() + 30;
  }

  getDescription(): string {
    return `${this.wrappee.getDescription()} + [Boost Électrique MGU-K (+30 km/h)]`;
  }

  getDecoratorNames(): string[] {
    return [...this.wrappee.getDecoratorNames(), "EngineBoostDecorator"];
  }
}

// Réduit l'adhérence et le rythme en cas de dommage aérodynamique.
export class AeroDamageDecorator extends CarDecorator {
  getPace(): number {
    return Math.max(70, this.wrappee.getPace() - 0.15);
  }

  getGripMultiplier(): number {
    return this.wrappee.getGripMultiplier() * 0.85;
  }

  getDescription(): string {
    return `${this.wrappee.getDescription()} + [Dommage Aéro (-15% Grip)]`;
  }

  getDecoratorNames(): string[] {
    return [...this.wrappee.getDecoratorNames(), "AeroDamageDecorator"];
  }
}

export class RaceCar extends BaseRaceCar {}
export class RaceCarDecorator extends CarDecorator {}
