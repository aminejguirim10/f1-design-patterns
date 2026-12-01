import { TEAMS_DATA } from "../types";
import { CarComponent } from "../decorator/car-decorator";

// Composite traite de la même façon les éléments seuls et les groupes d'éléments.

// Regroupe pilotes et écuries pour calculer leurs performances dans le championnat.
export interface RaceElement {
  getName(): string;
  getPace(): number;
  getPoints(): number;
  execute(command: string): void;
  describe(indent?: number): string;
}

// Représente une monoplace individuelle et ses résultats.
export class DriverCarLeaf implements RaceElement {
  constructor(
    private name: string,
    private number: number,
    private team: string,
    private pace: number,
    private points: number = 0,
  ) {}

  getName(): string {
    return `#${this.number} ${this.name}`;
  }

  getPace(): number {
    return this.pace;
  }

  getPoints(): number {
    return this.points;
  }

  addPoints(pts: number): void {
    this.points += pts;
  }

  execute(command: string): void {}

  describe(indent: number = 0): string {
    return `${" ".repeat(indent)}🏎 Pilote: ${this.getName()} (Pace: ${this.pace}, Pts: ${this.points})`;
  }
}

// Regroupe les monoplaces et leurs résultats au sein d'une écurie.
export class TeamGarageComposite implements RaceElement {
  private children: (RaceElement | CarComponent)[] = [];

  constructor(
    private teamName: string = "Apex F1 Team",
    private color: string = "#ff8700",
  ) {}

  add(child: RaceElement | CarComponent): void {
    this.children.push(child);
  }

  remove(child: RaceElement | CarComponent): void {
    const idx = this.children.indexOf(child);
    if (idx !== -1) this.children.splice(idx, 1);
  }

  getChildren(): (RaceElement | CarComponent)[] {
    return [...this.children];
  }

  getName(): string {
    return `Écurie ${this.teamName}`;
  }

  getPace(): number {
    if (this.children.length === 0) return 0;
    const sum = this.children.reduce((acc, c) => acc + c.getPace(), 0);
    return sum / this.children.length;
  }

  getPoints(): number {
    return this.children.reduce((acc, c) => {
      return acc + ("getPoints" in c ? (c as RaceElement).getPoints() : 0);
    }, 0);
  }

  execute(command: string): void {
    this.children.forEach((child) => {
      if ("execute" in child) (child as RaceElement).execute(command);
    });
  }

  describe(indent?: number): string {
    if (indent === undefined || indent === 0) {
      return `${this.children.length} monoplaces dans le garage`;
    }
    const header = `${" ".repeat(indent)}🏭 ${this.getName()} [Moyenne Pace: ${this.getPace().toFixed(1)} - Points: ${this.getPoints()}]:\n`;
    const body = this.children
      .map((c) => {
        if ("describe" in c && typeof (c as any).describe === "function") {
          return (c as RaceElement).describe(indent + 2);
        }
        const desc =
          "getDescription" in c
            ? (c as CarComponent).getDescription()
            : (c as RaceElement).getName();
        return `${" ".repeat(indent + 2)}${desc}`;
      })
      .join("\n");
    return header + body;
  }
}

// Regroupe toutes les écuries pour représenter le championnat.
export class PaddockChampionshipComposite implements RaceElement {
  private teams: RaceElement[] = [];

  add(team: RaceElement): void {
    this.teams.push(team);
  }

  remove(team: RaceElement): void {
    const idx = this.teams.indexOf(team);
    if (idx !== -1) this.teams.splice(idx, 1);
  }

  getChildren(): RaceElement[] {
    return [...this.teams];
  }

  getName(): string {
    return "Championnat du Monde F1 (Paddock)";
  }

  getPace(): number {
    if (this.teams.length === 0) return 0;
    return (
      this.teams.reduce((acc, t) => acc + t.getPace(), 0) / this.teams.length
    );
  }

  getPoints(): number {
    return this.teams.reduce((acc, t) => acc + t.getPoints(), 0);
  }

  execute(command: string): void {
    this.teams.forEach((t) => t.execute(command));
  }

  describe(indent: number = 0): string {
    const header = `${" ".repeat(indent)}🏆 ${this.getName()} (${this.teams.length} Écuries):\n`;
    return header + this.teams.map((t) => t.describe(indent + 2)).join("\n");
  }
}

export function buildChampionshipPaddock(): PaddockChampionshipComposite {
  const paddock = new PaddockChampionshipComposite();
  TEAMS_DATA.forEach(([teamName, color, drivers]) => {
    const garage = new TeamGarageComposite(teamName, color);
    drivers.forEach(([name, number, pace]) => {
      garage.add(
        new DriverCarLeaf(
          String(name),
          Number(number),
          teamName,
          Number(pace),
          0,
        ),
      );
    });
    paddock.add(garage);
  });
  return paddock;
}

export class TeamGarage extends TeamGarageComposite {}
