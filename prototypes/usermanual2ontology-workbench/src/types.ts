// The data the prototype passes around. Nothing here knows about a screen, so the ways of working
// "guided questions" and "growing map" can be added later on top of the same data.
export type BlockType = "h1" | "h2" | "h3" | "p" | "ul" | "ol" | "tr";
export interface Block { id: string; type: BlockType; text: string; plain: string }
export interface Manual { key: string; no: number; title: string; blocks: Block[] }

export type LinkKind = "is_a" | "not_a" | "relation";
/** level: the level of this one arrow. Without one, a relation has the level of its name, and "is a" shows with its boxes. */
export interface Link { from: string; kind: LinkKind; property: string; label: string; to: string; level?: number }
/** A link as the person left it, with the exceptions they added. */
export interface LiveLink extends Link { except?: string[]; at: number }
export interface Fact { name: string; value: string }
/** open: nobody has decided yet whether it is a concept (class) or an instance. */
export type TermType = "class" | "individual" | "rule" | "open";
/** level of an element: 1 to 4. Without one, it has the level that Claude gave to its statement. */
export interface Term { id: string; label: string; type: TermType; altLabels: string[]; definition: string; /** Free text for people and the assistant. The ontology wins if the two disagree. */ description?: string; facts: Fact[]; level?: number }
/** Another word for a concept or relation that exists already, added by hand. `of` is its id. */
export interface Word { of: string; word: string }
/** What a person has added to a relation. `of` is its id, `inverse` how one says it from the other side. */
export interface RelationNote { of: string; label: string; altLabels: string[]; definition: string; description: string; inverse: string; level?: number }
export type ValueType = "string" | "decimal" | "integer" | "boolean" | "date";
/** A property of a concept, an instance or a relation, for example the weight of a dog in kg. */
export interface Property { of: string; id: string; label: string; type: ValueType; unit: string; value: string; description: string; level?: number }
export interface Option { label: string; effect: string; statement: string; terms: Term[]; links: Link[]; words?: Word[]; relations?: RelationNote[]; properties?: Property[]; manualTodo: string | null }
export interface Quote { block: string; text: string }
export type Stage = "fundamental" | "frequent" | "instance" | "detail";
export type Kind = "concept" | "relation" | "instances" | "rule" | "synonym" | "two_meanings" | "contradiction" | "outdated" | "property";
export interface Proposal { key: string; stage: Stage; level: number; kind: Kind; question: string; why: string; quotes: Quote[]; options: Option[]; byHand?: boolean }
export interface Excludable { from: string; to: string; kind: "story" | "how_to" | "other"; title: string; reason: string }
export interface Extraction { excludable: Excludable[]; proposals: Proposal[] }
export interface Usage { model: string; inputTokens: number; outputTokens: number; costUsd: number | null; seconds: number }
export interface Run extends Extraction { dropped: string[]; usage: Usage[] }

export type Status = "EXTRACTED" | "DRAFT" | "PROPOSED" | "APPROVED" | "REJECTED" | "DEPRECATED" | "RETIRED";
/** GONE: excluded or discarded by the editor. It is not one of the element states: the element has left the ontology. */
export interface Item { st: Status | "GONE"; level: number; option: number; /** The answer as a person changed it. It replaces the option. */ edited?: Option; say?: string; reason?: string; rejected?: string; off?: number[]; approvedAs?: string[]; /** The approved version, so a change to it can be discarded. */ approvedItem?: Item; /** Exceptions to an "is a" connection: link number to the terms it does not hold for. */ except?: Record<string, string[]>; by?: string }
export type Items = Record<string, Item>;
export type WayOfWorking = "workbench"; // later: "questions" | "map", chosen per ontology and per added manual
export interface Decisions { version: 1; way: WayOfWorking; items: Items; added: Proposal[]; excluded: Record<string, "OUT" | "KEEP"> }
