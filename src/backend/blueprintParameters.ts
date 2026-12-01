import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BlueprintParameter, Item, ParameterValues } from "./types.ts";

const path = (state: string) => join(state, "blueprint-parameters.json");
type Definitions = Map<string, BlueprintParameter[]>;

export function readBlueprintParameters(state: string): Definitions {
  const file = path(state);
  return new Map(existsSync(file) ? Object.entries(JSON.parse(readFileSync(file, "utf8"))) : []);
}

/** Leave workwork's Markdown format unchanged and keep Factory's queue-time fields alongside its state. */
export function saveBlueprintParameters(
  state: string,
  name: string,
  parameters: BlueprintParameter[],
) {
  const all = readBlueprintParameters(state);
  if (parameters.length) all.set(name, parameters);
  else if (!all.delete(name)) return;
  const file = path(state);
  const next = `${file}.${randomUUID()}`;
  writeFileSync(next, `${JSON.stringify(Object.fromEntries(all), null, 2)}\n`, { mode: 0o600 });
  renameSync(next, file);
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

function strings(value: unknown, where: string): string[] {
  if (!Array.isArray(value) || value.some((each) => typeof each !== "string" || !each.trim()))
    throw new Error(`${where} must be a list of non-empty strings`);
  return value.map((each: string) => each.trim());
}

function checkValues(parameter: BlueprintParameter, values: string[]) {
  if (parameter.kind !== "multiple" && values.length > 1)
    throw new Error(`${parameter.label} takes only one value`);
  if (new Set(values).size !== values.length) throw new Error(`${parameter.label} repeats a value`);
  if (parameter.kind !== "text" && values.some((value) => !parameter.options.includes(value)))
    throw new Error(`${parameter.label} has an unknown choice`);
}

export function validateBlueprintParameters(input: unknown): BlueprintParameter[] {
  if (!Array.isArray(input)) throw new Error("Parameters must be a list");
  const labels = new Set<string>();
  return input.map((field: unknown) => {
    if (!record(field) || typeof field.label !== "string" || !field.label.trim())
      throw new Error("Every parameter needs a label");
    const label = field.label.trim();
    if (labels.has(label)) throw new Error(`Duplicate parameter: ${label}`);
    labels.add(label);
    const { kind, required } = field;
    if (kind !== "single" && kind !== "multiple" && kind !== "text")
      throw new Error(`${label} needs a type: single select, multi-select, or text`);
    if (typeof required !== "boolean") throw new Error(`${label} needs a required setting`);
    const options = strings(field.options, `${label} choices`);
    if (
      kind === "text"
        ? options.length > 0
        : options.length < 2 || options.length !== new Set(options).size
    )
      throw new Error(
        kind === "text"
          ? `${label} cannot have choices`
          : `${label} needs at least two distinct choices`,
      );
    const defaults = strings(field.defaults, `${label} defaults`);
    const parameter: BlueprintParameter = { label, kind, required, options, defaults };
    checkValues(parameter, defaults);
    return parameter;
  });
}

/** Resolves the whole batch first. Omitted fields use defaults; [] explicitly clears an optional field. */
export function resolveBlueprintValues(
  items: Item[],
  definitions: Definitions,
  input: unknown = {},
) {
  if (!record(input)) throw new Error("Expected parameter values by blueprint");
  const names = new Set(items.map((item) => item.blueprint));
  for (const name of Object.keys(input))
    if (!names.has(name)) throw new Error(`No candidate uses blueprint ${name}`);
  const resolved = new Map<string, ParameterValues>();
  for (const name of names) {
    const parameters = definitions.get(name) ?? [];
    const supplied = Object.hasOwn(input, name) ? input[name] : {};
    if (!record(supplied)) throw new Error(`${name} needs values by parameter label`);
    for (const label of Object.keys(supplied))
      if (!parameters.some((parameter) => parameter.label === label))
        throw new Error(`${name} has no parameter named ${label}`);
    if (!parameters.length) continue;
    const values = parameters.map((parameter) => {
      const { label, required, defaults } = parameter;
      const selected = Object.hasOwn(supplied, label) ? strings(supplied[label], label) : defaults;
      checkValues(parameter, selected);
      if (required && !selected.length) throw new Error(`${name}: enter a value for ${label}`);
      return [label, selected] as const;
    });
    resolved.set(name, Object.fromEntries(values.filter(([, selected]) => selected.length)));
  }
  return resolved;
}
