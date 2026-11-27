import { Tyre } from "../types";

// Abstract Factory crée des familles d'objets liés sans exposer leurs classes concrètes.

// Définit les composants cohérents de chaque écurie : moteur, aérodynamique et stratégie.
export interface Engine {
  getSupplier(): string;
  getHorsepower(): number;
  getSoundProfile(): string;
}

export interface AeroPackage {
  getDownforceLevel(): "Faible" | "Moyen" | "Élevé";
  getTopSpeedKmh(): number;
  getAeroDescription(): string;
}

export interface PitStrategyPlan {
  getStrategyName(): string;
  getPlannedStops(): number;
  getStintCompounds(): Tyre[];
}

export interface TeamPackageFactory {
  createEngine(): Engine;
  createAero(): AeroPackage;
  createStrategy(): PitStrategyPlan;
}

// Fournit les réglages du moteur, de l'aérodynamique et de la stratégie Ferrari.
class FerrariEngine implements Engine {
  getSupplier() {
    return "Ferrari 066/12 V6 Turbo Hybride";
  }
  getHorsepower() {
    return 1025;
  }
  getSoundProfile() {
    return "Aigu & puissant · 15 000 tr/min";
  }
}
class FerrariAero implements AeroPackage {
  getDownforceLevel() {
    return "Élevé" as const;
  }
  getTopSpeedKmh() {
    return 348;
  }
  getAeroDescription() {
    return "Appui maximal pour virages serrés";
  }
}
class FerrariStrategy implements PitStrategyPlan {
  getStrategyName() {
    return "Stratégie Scuderia : Attaque agressive à 2 arrêts";
  }
  getPlannedStops() {
    return 2;
  }
  getStintCompounds(): Tyre[] {
    return ["SOFT", "MEDIUM", "SOFT"];
  }
}

export class FerrariPackageFactory implements TeamPackageFactory {
  createEngine(): Engine {
    return new FerrariEngine();
  }
  createAero(): AeroPackage {
    return new FerrariAero();
  }
  createStrategy(): PitStrategyPlan {
    return new FerrariStrategy();
  }
}

// Fournit les réglages du moteur, de l'aérodynamique et de la stratégie Mercedes.
class MercedesEngine implements Engine {
  getSupplier() {
    return "Mercedes-AMG M16 E Performance";
  }
  getHorsepower() {
    return 1030;
  }
  getSoundProfile() {
    return "Sifflement turbo précis & linéaire";
  }
}
class MercedesAero implements AeroPackage {
  getDownforceLevel() {
    return "Moyen" as const;
  }
  getTopSpeedKmh() {
    return 352;
  }
  getAeroDescription() {
    return "Efficacité aérodynamique et vitesse de pointe";
  }
}
class MercedesStrategy implements PitStrategyPlan {
  getStrategyName() {
    return "Stratégie Mercedes : 1 arrêt optimisé Medium → Hard";
  }
  getPlannedStops() {
    return 1;
  }
  getStintCompounds(): Tyre[] {
    return ["MEDIUM", "HARD"];
  }
}

export class MercedesPackageFactory implements TeamPackageFactory {
  createEngine(): Engine {
    return new MercedesEngine();
  }
  createAero(): AeroPackage {
    return new MercedesAero();
  }
  createStrategy(): PitStrategyPlan {
    return new MercedesStrategy();
  }
}

// Fournit les réglages du moteur, de l'aérodynamique et de la stratégie Red Bull.
class RedBullEngine implements Engine {
  getSupplier() {
    return "Honda RBPT RBPTH002";
  }
  getHorsepower() {
    return 1035;
  }
  getSoundProfile() {
    return "Son rauque avec forte récupération d’énergie MGU-H";
  }
}
class RedBullAero implements AeroPackage {
  getDownforceLevel() {
    return "Élevé" as const;
  }
  getTopSpeedKmh() {
    return 355;
  }
  getAeroDescription() {
    return "Effet de sol extrême signé Adrian Newey";
  }
}
class RedBullStrategy implements PitStrategyPlan {
  getStrategyName() {
    return "Stratégie Red Bull : Undercut agressif";
  }
  getPlannedStops() {
    return 2;
  }
  getStintCompounds(): Tyre[] {
    return ["SOFT", "HARD", "MEDIUM"];
  }
}

export class RedBullPackageFactory implements TeamPackageFactory {
  createEngine(): Engine {
    return new RedBullEngine();
  }
  createAero(): AeroPackage {
    return new RedBullAero();
  }
  createStrategy(): PitStrategyPlan {
    return new RedBullStrategy();
  }
}

// Fournit les réglages du moteur, de l'aérodynamique et de la stratégie McLaren.
export class McLarenPackageFactory implements TeamPackageFactory {
  createEngine(): Engine {
    return new MercedesEngine();
  }
  createAero(): AeroPackage {
    return {
      getDownforceLevel: () => "Élevé",
      getTopSpeedKmh: () => 350,
      getAeroDescription: () => "Aileron flexible à faible traînée",
    };
  }
  createStrategy(): PitStrategyPlan {
    return {
      getStrategyName: () =>
        "Stratégie Papaye : Gestion des pneus Medium → Hard",
      getPlannedStops: () => 1,
      getStintCompounds: () => ["MEDIUM", "HARD"],
    };
  }
}

export function getTeamPackageFactory(teamName: string): TeamPackageFactory {
  if (teamName.includes("Ferrari")) return new FerrariPackageFactory();
  if (teamName.includes("Mercedes")) return new MercedesPackageFactory();
  if (teamName.includes("Red Bull")) return new RedBullPackageFactory();
  return new McLarenPackageFactory();
}

export class GrandPrixTeamFactory {
  createCar() {
    return {
      engine: "V6 hybride 1.6L Turbo",
      soundProfile: "Turbo hybride · 15 000 tr/min",
      strategy: "Fenêtre d’arrêt : tour 22–28",
    };
  }
  createStrategy() {
    return "Deux arrêts · Medium → Hard → Soft";
  }
}
