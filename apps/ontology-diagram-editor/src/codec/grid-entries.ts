// The entries of the section `grids` (spec 0021 FR-15, ADR-1014): the box of every grid shown at the level
// and its bars by name, and for a grid defined there its two classes, the orders the user changed (the one
// list that is not sorted) and its rank.
import type { Box, GridAxis, GridChoice } from "../model/index.ts";
import { boxJson, isObject, isStringList, toBox, type Json, type JsonObject } from "./json.ts";

export interface GridEntry {
  box: Box;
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
  return rank === 1 ? { columns, rows } : { columns, rows, rank };
}

export function toGrid(value: unknown): GridEntry | undefined {
  const box = toBox(value);
  if (!box || !isObject(value) || !isStringList(value.bars)) return undefined;
  const bars = [...value.bars].sort();
  if (value.columns === undefined && value.rows === undefined) return { box, bars };
  const choice = toChoice(value);
  return choice && { box, bars, choice };
}
