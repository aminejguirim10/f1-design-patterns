import { RaceEventBus } from "../singleton/race-event-bus";

// Strategy permet de changer un algorithme sans modifier le code qui l'utilise.

// Définit les stratégies qui ajustent le rythme et l'usure des pneus.
export interface PaceStrategy {
  readonly name: string;
  readonly description: string;
  calculateMultiplier(tireAge: number): number;
  getWearRate(): number;
}

export class AttackStrategy implements PaceStrategy {
  readonly name = "Attaque Maximale";
  readonly description =
    "Plein régime (+4% de vitesse), dégradation des pneus accélérée (+25%)";

  calculateMultiplier(): number {
    return 1.04;
  }

  getWearRate(): number {
    return 1.25;
  }
}

export class BalancedStrategy implements PaceStrategy {
  readonly name = "Rythme Équilibré";
  readonly description =
    "Gestion optimale entre vitesse et durée de vie du train de pneus";

  calculateMultiplier(): number {
    return 1.0;
  }

  getWearRate(): number {
    return 1.0;
  }
}

export class TyreSavingStrategy implements PaceStrategy {
  readonly name = "Conservation des Pneus";
  readonly description =
    "Préservation des gommes (-38% d’usure), gestion des phases de surchauffe";

  calculateMultiplier(tireAge: number): number {
    return tireAge > 35 ? 0.94 : 0.985;
  }

  getWearRate(): number {
    return 0.62;
  }
}

// Applique la stratégie choisie et diffuse ses changements dans la course.
export class StrategyContext {
  private strategy: PaceStrategy;

  constructor(initialStrategy: PaceStrategy = new BalancedStrategy()) {
    this.strategy = initialStrategy;
  }

  public setStrategy(strategy: PaceStrategy): void {
    this.strategy = strategy;
    RaceEventBus.getInstance().publish({
      type: "race:strategy",
      strategy: strategy.name,
      mode: strategy.description,
    });
  }

  public getStrategy(): PaceStrategy {
    return this.strategy;
  }

  public calculateMultiplier(tireAge: number): number {
    return this.strategy.calculateMultiplier(tireAge);
  }

  public getWearRate(): number {
    return this.strategy.getWearRate();
  }
}
