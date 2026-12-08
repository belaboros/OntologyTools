// The entries of the section `grids` (spec 0021 FR-15, spec 0022 FR-12; ADR-1016): the box of every grid shown
// at the level and what is arranged in it by name (bars and headings), and for a grid defined there its two
// classes, the orders the user changed (the one list that is not sorted), its rank and whether it has class shapes.
import type { Box, GridAxis, GridChoice } from "../model/index.ts";
import { boxJson, isObject, isStringList, toBox, type Json, type JsonObject } from "./json.ts";

export interface GridEntry {
  box: Box;
  /** Everything arranged in the grid: its columns and rows, and with class shapes also the two classes. */
  bars: string[];
  /** Only if the grid is defined at the file's level. */
  choice?: GridChoice;
}

const axisJson = ({ class: cls, order }: GridAxis): Json => (order?.length ? { class: cls, order } : { class: cls });

export function gridJson({ box, bars, choice }: GridEntry): Json {
  const json: JsonObject = { ...boxJson(box), bars: [...bars].sort() };
  if (!choice) return json;
  json.columns = axisJson(choice.columns);
  json.rows = axisJson(choice.rows);
  if ((choice.rank ?? 1) !== 1) json.rank = choice.rank!;
  if (choice.classShapes) json.classShapes = true;
  return json;
}

function toAxis(value: unknown): GridAxis | undefined {
  if (!isObject(value) || typeof value.class !== "string") return undefined;
  if (value.order === undefined) return { class: value.class };
  return isStringList(value.order) ? { class: value.class, order: value.order } : undefined;
}

const isRank = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 1;

function toChoice(value: Record<string, unknown>): GridChoice | undefined {
  const columns = toAxis(value.columns);
  const rows = toAxis(value.rows);
  const { rank = 1 } = value;
  if (!columns || !rows || !isRank(rank)) return undefined;
  const choice: GridChoice = rank === 1 ? { columns, rows } : { columns, rows, rank };
  return withClassShapes(choice, value.classShapes);
}

function withClassShapes(choice: GridChoice, value: unknown = false): GridChoice | undefined {
  if (typeof value !== "boolean") return undefined;
  return value ? { ...choice, classShapes: true } : choice;
}

/** A v4 entry: the same without class shapes, whatever it says. */
export const toGridV4 = (value: unknown): GridEntry | undefined => toGrid(isObject(value) ? { ...value, classShapes: undefined } : value);

export function toGrid(value: unknown): GridEntry | undefined {
  const box = toBox(value);
  if (!box || !isObject(value) || !isStringList(value.bars)) return undefined;
  const bars = [...value.bars].sort();
  if (value.columns === undefined && value.rows === undefined) return { box, bars };
  const choice = toChoice(value);
  return choice && { box, bars, choice };
}
