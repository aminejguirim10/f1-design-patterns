import { Driver, Tyre, TEAMS_DATA } from "../types";

// Factory Method délègue la création des objets à des méthodes spécialisées.

// Crée les pilotes de la grille avec les caractéristiques de leur catégorie.
export interface DriverProduct {
  id: string;
  name: string;
  number: number;
  team: string;
  color: string;
  basePace: number;
  category: "CHAMPION" | "ROOKIE" | "VETERAN";
  toDriver(index: number): Driver;
}

export class ChampionshipDriver implements DriverProduct {
  readonly category = "CHAMPION" as const;

  constructor(
    public id: string,
    public name: string,
    public number: number,
    public team: string,
    public color: string,
    public basePace: number,
  ) {}

  toDriver(index: number): Driver {
    return {
      id: this.id,
      name: this.name,
      number: this.number,
      team: this.team,
      color: this.color,
      position: index + 1,
      gap: index === 0 ? "LEADER" : `+${(index * 1.142).toFixed(3)}s`,
      tire: (index < 7 ? "MEDIUM" : index < 15 ? "HARD" : "SOFT") as Tyre,
      tireAge: 6 + (index % 5),
      laps: 1,
      pace: this.basePace,
      pitting: false,
    };
  }
}

export class RookieDriver implements DriverProduct {
  readonly category = "ROOKIE" as const;

  constructor(
    public id: string,
    public name: string,
    public number: number,
    public team: string,
    public color: string,
    public basePace: number,
  ) {}

  toDriver(index: number): Driver {
    return {
      id: this.id,
      name: `${this.name} (R)`,
      number: this.number,
      team: this.team,
      color: this.color,
      position: index + 1,
      gap: `+${(index * 1.35).toFixed(3)}s`,
      tire: "HARD",
      tireAge: 2,
      laps: 1,
      pace: this.basePace - 2,
      pitting: false,
    };
  }
}

// Laisse chaque créateur choisir le type de pilote à préparer.
export abstract class DriverCreator {
  public abstract factoryMethod(spec: {
    id: string;
    name: string;
    number: number;
    team: string;
    color: string;
    pace: number;
  }): DriverProduct;

  public prepareDriver(spec: {
    id: string;
    name: string;
    number: number;
    team: string;
    color: string;
    pace: number;
  }): DriverProduct {
    const driver = this.factoryMethod(spec);
    return driver;
  }
}

export class ChampionshipDriverCreator extends DriverCreator {
  public factoryMethod(spec: {
    id: string;
    name: string;
    number: number;
    team: string;
    color: string;
    pace: number;
  }): DriverProduct {
    return new ChampionshipDriver(
      spec.id,
      spec.name,
      spec.number,
      spec.team,
      spec.color,
      spec.pace,
    );
  }
}

export class RookieDriverCreator extends DriverCreator {
  public factoryMethod(spec: {
    id: string;
    name: string;
    number: number;
    team: string;
    color: string;
    pace: number;
  }): DriverProduct {
    return new RookieDriver(
      spec.id,
      spec.name,
      spec.number,
      spec.team,
      spec.color,
      spec.pace,
    );
  }
}

export const GRID = (() => {
  const creator = new ChampionshipDriverCreator();
  return TEAMS_DATA.flatMap(([team, color, drivers]) =>
    drivers.map(([name, number, pace]) => {
      const product = creator.prepareDriver({
        id: String(number),
        name: String(name),
        number: Number(number),
        team: String(team),
        color: String(color),
        pace: Number(pace),
      });
      return {
        id: product.id,
        name: product.name,
        number: product.number,
        team: product.team,
        color: product.color,
        pace: product.basePace,
      };
    }),
  );
})();

export class GrandPrixDriverFactory {
  create(): Driver[] {
    const creator = new ChampionshipDriverCreator();
    return GRID.map((d, index) => creator.factoryMethod(d).toDriver(index));
  }
}
