import type { Graph, Mastery } from "@/lib/graph/types";

// Development-only synthetic map: 34 mechanics and waves concepts, all four states, a wide branch and one concept
// with no links. Used by the /dev previews and tests, never shown to students.
const rows: [id: string, name: string, needs: string[], state?: Mastery][] = [
  ["units", "Units and measurement", [], "green"],
  ["scalars", "Scalars", [], "green"],
  ["trig", "Trigonometry basics", [], "gap"],
  ["algebra", "Rearranging formulas", [], "green"],
  ["graphs", "Reading motion graphs", [], "amber"],
  ["vectors", "Vectors", ["scalars", "trig"], "gap"],
  ["displacement", "Displacement", ["vectors", "units"], "green"],
  ["velocity", "Velocity", ["displacement", "graphs"], "green"],
  ["acceleration", "Acceleration", ["velocity"], "amber"],
  ["suvat", "Equations of motion (SUVAT)", ["acceleration", "algebra"], "amber"],
  ["projectiles", "Projectile motion", ["suvat", "vectors"], "gap"],
  ["forces", "Forces and free-body diagrams", ["vectors"], "amber"],
  ["newton1", "Newton's first law", ["forces"], "green"],
  ["newton2", "Newton's second law", ["forces", "acceleration"]],
  ["newton3", "Newton's third law", ["forces"], "gap"],
  ["friction", "Friction", ["newton2"]],
  ["inclines", "Inclined planes", ["friction", "trig"]],
  ["momentum", "Momentum", ["newton2", "velocity"]],
  ["impulse", "Impulse", ["momentum"]],
  ["collisions", "Elastic and inelastic collisions", ["momentum", "kinetic"]],
  ["work", "Work done by a force", ["forces", "displacement"], "green"],
  ["kinetic", "Kinetic energy", ["work", "velocity"], "amber"],
  ["potential", "Gravitational potential energy", ["work"]],
  ["conservation", "Conservation of energy", ["kinetic", "potential"]],
  ["power", "Power", ["work"]],
  ["circular", "Circular motion", ["newton2", "vectors"]],
  ["gravitation", "Newton's law of gravitation", ["circular"]],
  ["orbits", "Satellites and orbits", ["gravitation", "conservation"]],
  ["hooke", "Hooke's law", ["forces"]],
  ["shm", "Simple harmonic motion", ["hooke", "circular"]],
  ["pendulum", "The simple pendulum", ["shm", "trig"]],
  ["waves", "Travelling waves", ["shm"]],
  ["interference", "Interference and superposition", ["waves"]],
  ["history", "How the metre was defined", []],
];

export const denseGraph: Graph = {
  nodes: rows.map(([id, name], i) => ({ id, name, summary: `Synthetic sample concept: ${name.toLowerCase()}.`, pages: i % 5 === 4 ? [] : [i + 1], fromNotes: i % 5 !== 4 })),
  links: rows.flatMap(([id, , needs]) => needs.map((source, i) => ({ source, target: id, strength: i ? 0.6 : 0.9 }))),
};
export const denseMastery: Record<string, Mastery> = Object.fromEntries(rows.flatMap(([id, , , s]) => (s ? [[id, s]] : [])));
