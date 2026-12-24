// Définit les types et les données partagés par les modules de course.

export type RaceStatus =
  | "green"
  | "safety-car"
  | "virtual-safety-car"
  | "red-flag"
  | "finished";
export type Tyre = "SOFT" | "MEDIUM" | "HARD";

export type Driver = {
  id: string;
  name: string;
  number: number;
  team: string;
  color: string;
  position: number;
  gap: string;
  tire: Tyre;
  tireAge: number;
  laps: number;
  pace: number;
  pitting: boolean;
};

export type RaceEvent = {
  type:
    | "race:tick"
    | "race:status"
    | "race:pit"
    | "race:command"
    | "race:decorator"
    | "race:strategy"
    | "race:crash";
  message?: string;
  status?: RaceStatus;
  reason?: string;
  driverId?: string;
  tire?: Tyre;
  commandName?: string;
  action?: "add" | "remove";
  decorator?: string;
  strategy?: string;
  mode?: string;
  intensity?: number;
  contactType?: "scrape" | "bump" | "crash";
  contactProgress?: number;
  contactLane?: number;
};

export const TEAMS_DATA = [
  [
    "McLaren",
    "#ff8700",
    [
      ["Lando Norris", 1, 95],
      ["Oscar Piastri", 81, 93],
    ],
  ],
  [
    "Ferrari",
    "#e8002d",
    [
      ["Charles Leclerc", 16, 94],
      ["Lewis Hamilton", 44, 94],
    ],
  ],
  [
    "Red Bull Racing",
    "#3671c6",
    [
      ["Max Verstappen", 3, 96],
      ["Isack Hadjar", 6, 89],
    ],
  ],
  [
    "Mercedes",
    "#27f4d2",
    [
      ["George Russell", 63, 93],
      ["Kimi Antonelli", 12, 90],
    ],
  ],
  [
    "Aston Martin",
    "#229971",
    [
      ["Fernando Alonso", 14, 92],
      ["Lance Stroll", 18, 88],
    ],
  ],
  [
    "Williams",
    "#64c4ff",
    [
      ["Alexander Albon", 23, 91],
      ["Carlos Sainz", 55, 92],
    ],
  ],
  [
    "Alpine",
    "#0093cc",
    [
      ["Pierre Gasly", 10, 90],
      ["Franco Colapinto", 43, 88],
    ],
  ],
  [
    "Haas",
    "#b6babd",
    [
      ["Oliver Bearman", 87, 89],
      ["Rafael Câmara", 50, 87],
    ],
  ],
  [
    "Racing Bulls",
    "#6692ff",
    [
      ["Liam Lawson", 30, 89],
      ["Arvid Lindblad", 41, 87],
    ],
  ],
  [
    "Audi",
    "#f50537",
    [
      ["Nico Hülkenberg", 27, 89],
      ["Gabriel Bortoleto", 5, 88],
    ],
  ],
  [
    "Cadillac",
    "#b9a678",
    [
      ["Sergio Pérez", 11, 91],
      ["Valtteri Bottas", 77, 90],
    ],
  ],
] as const;
