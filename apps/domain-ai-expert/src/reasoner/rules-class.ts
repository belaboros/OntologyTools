// OWL 2 RL class-expression rules (W3C names), FR-3. The structure of the restriction (onProperty,
// hasValue, ...) is matched but not recorded as premises: the restriction's rendering shows it.
import { isLiteral, literalParts, OWL, RDF_TYPE as T } from "../graph/index.ts";
import { patternRule, type Binding } from "./pattern.ts";
import type { Rule } from "./types.ts";

const SAME = OWL.sameAs;
const isOne = (term: string | undefined): boolean => term !== undefined && isLiteral(term) && Number(literalParts(term).text) === 1;
const oneAndDistinct = (b: Binding): boolean => isOne(b["?n"]) && b["?y1"] !== b["?y2"];
const qualifiedOne = (b: Binding): boolean => oneAndDistinct(b) && b["?c"] !== OWL.Thing;

function maxQualified(name: string, countPredicate: string): Rule {
  return patternRule({
    name,
    premises: [
      ["?r", countPredicate, "?n"], ["?r", OWL.onProperty, "?p"], ["?r", OWL.onClass, "?c"],
      ["?x", T, "?r"], ["?x", "?p", "?y1"], ["?y1", T, "?c"], ["?x", "?p", "?y2"], ["?y2", T, "?c"],
    ],
    hidden: [0, 1, 2],
    conclusions: [["?y1", SAME, "?y2"]],
    where: qualifiedOne,
  });
}

export const CLASS_RULES: Rule[] = [
  patternRule({ name: "cls-hv1", premises: [["?r", OWL.hasValue, "?v"], ["?r", OWL.onProperty, "?p"], ["?x", T, "?r"]], hidden: [0, 1], conclusions: [["?x", "?p", "?v"]] }),
  patternRule({ name: "cls-hv2", premises: [["?r", OWL.hasValue, "?v"], ["?r", OWL.onProperty, "?p"], ["?x", "?p", "?v"]], hidden: [0, 1], conclusions: [["?x", T, "?r"]] }),
  patternRule({
    name: "cls-svf1",
    premises: [["?r", OWL.someValuesFrom, "?c"], ["?r", OWL.onProperty, "?p"], ["?x", "?p", "?y"], ["?y", T, "?c"]],
    hidden: [0, 1], conclusions: [["?x", T, "?r"]],
  }),
  patternRule({
    name: "cls-svf2", premises: [["?r", OWL.someValuesFrom, OWL.Thing], ["?r", OWL.onProperty, "?p"], ["?x", "?p", "?y"]], hidden: [0, 1], conclusions: [["?x", T, "?r"]],
  }),
  patternRule({
    name: "cls-avf", premises: [["?r", OWL.allValuesFrom, "?c"], ["?r", OWL.onProperty, "?p"], ["?x", T, "?r"], ["?x", "?p", "?y"]], hidden: [0, 1], conclusions: [["?y", T, "?c"]],
  }),
  patternRule({
    name: "cls-maxc2",
    premises: [["?r", OWL.maxCardinality, "?n"], ["?r", OWL.onProperty, "?p"], ["?x", T, "?r"], ["?x", "?p", "?y1"], ["?x", "?p", "?y2"]],
    hidden: [0, 1], conclusions: [["?y1", SAME, "?y2"]], where: oneAndDistinct,
  }),
  maxQualified("cls-maxqc3", OWL.maxQualifiedCardinality),
  patternRule({
    name: "cls-maxqc4",
    premises: [["?r", OWL.maxQualifiedCardinality, "?n"], ["?r", OWL.onProperty, "?p"], ["?r", OWL.onClass, OWL.Thing], ["?x", T, "?r"], ["?x", "?p", "?y1"], ["?x", "?p", "?y2"]],
    hidden: [0, 1, 2], conclusions: [["?y1", SAME, "?y2"]], where: oneAndDistinct,
  }),
  maxQualified("cls-exqc1", OWL.qualifiedCardinality),
];
