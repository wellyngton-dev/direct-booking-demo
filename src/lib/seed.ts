import type { Suite } from "./types";

// Fictitious data. No real business, guest or revenue figures.
export const SUITES: Suite[] = [
  {
    id: "standard",
    name: "Suíte Standard",
    description: "Cama queen, ar-condicionado e Smart TV.",
    capacity: 2,
    amenities: ["Wi-Fi", "Smart TV", "Frigobar"],
    prices: { "2h": 8900, "4h": 12900, "12h": 19900 },
  },
  {
    id: "hidro",
    name: "Suíte Hidro",
    description: "Hidromassagem, som ambiente e iluminação regulável.",
    capacity: 2,
    amenities: ["Hidromassagem", "Som Bluetooth", "Wi-Fi"],
    prices: { "2h": 14900, "4h": 19900, "12h": 29900 },
  },
  {
    id: "master",
    name: "Suíte Master",
    description: "Piscina aquecida, sauna e garagem privativa.",
    capacity: 4,
    amenities: ["Piscina", "Sauna", "Garagem privativa"],
    prices: { "2h": 24900, "4h": 32900, "12h": 49900 },
  },
];

export const DEMO_GUESTS = [
  ["Ana Ribeiro", "(11) 90000-0001"],
  ["Bruno Lima", "(11) 90000-0002"],
  ["Carla Mendes", "(11) 90000-0003"],
  ["Diego Alves", "(11) 90000-0004"],
] as const;
