import { ChevronDownIcon, ChevronRightIcon, PlusIcon, XIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { BlueprintParameter } from "@/backend/types.ts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CompactFieldGroup } from "@/components/variants/field";
import { RowItem } from "@/components/variants/item";

type Kind = BlueprintParameter["kind"];
const kinds: Record<Kind, string> = {
  single: "Single select",
  multiple: "Multi-select",
  text: "Text",
};
const typeOptions = (Object.keys(kinds) as Kind[]).map((value) => ({ value, label: kinds[value] }));
type Choice = { value: string; label: string };
type ParameterDraft = Omit<BlueprintParameter, "options" | "defaults"> & {
  key: number;
  choices: Choice[];
  defaultChoices: string[];
  defaultText: string;
};

// Use draft-only choice keys so renaming a choice doesn't unset its default.
export function parameterDrafts(parameters: BlueprintParameter[] = []): ParameterDraft[] {
  return parameters.map(({ options, defaults, ...parameter }, key) => ({
    ...parameter,
    key,
    choices: options.map((label, index) => ({ value: String(index), label })),
    defaultChoices: options.flatMap((label, index) =>
      defaults.includes(label) ? [String(index)] : [],
    ),
    defaultText: parameter.kind === "text" ? (defaults[0] ?? "") : "",
  }));
}

export function compileParameter({
  label,
  choices,
  defaultChoices,
  defaultText,
  kind,
  required,
}: ParameterDraft): BlueprintParameter {
  return {
    label: label.trim(),
    kind,
    required,
    options: kind === "text" ? [] : choices.map((choice) => choice.label.trim()),
    defaults:
      kind === "text"
        ? [defaultText.trim()].filter(Boolean)
        : choices
            .filter(({ value }) => defaultChoices.includes(value))
            .map((choice) => choice.label.trim()),
  };
}

const focus = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus());
const choice = (index: number): Choice => ({ value: String(index), label: "" });

export function BlueprintParametersEditor({
  draft,
  onChange,
}: {
  draft: ParameterDraft[];
  onChange: (draft: ParameterDraft[]) => void;
}) {
  const prefix = useId();
  const nextKey = useRef(draft.length);
  const [expanded, setExpanded] = useState<number>();
  const add = () => {
    const key = nextKey.current++;
    onChange([
      ...draft,
      {
        key,
        label: "",
        kind: "text",
        required: false,
        choices: [],
        defaultChoices: [],
        defaultText: "",
      },
    ]);
    setExpanded(key);
    focus(`${prefix}-${key}-label`);
  };

  return (
    <section className="flex flex-col gap-3 border-t pt-4" aria-labelledby="blueprint-parameters">
      <div className="flex flex-col gap-1">
        <h3 className="text-base font-medium" id="blueprint-parameters" tabIndex={-1}>
          Parameters
        </h3>
        <p className="text-sm text-muted-foreground">
          Choose what to ask when queueing a candidate. Defaults let you queue without opening the
          form.
        </p>
      </div>
      {draft.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {draft.map((parameter) => (
            <ParameterEditor
              key={parameter.key}
              id={`${prefix}-${parameter.key}`}
              parameter={parameter}
              open={expanded === parameter.key}
              onOpenChange={(open) => setExpanded(open ? parameter.key : undefined)}
              onChange={(change) =>
                onChange(
                  draft.map((entry) =>
                    entry.key === parameter.key ? { ...entry, ...change } : entry,
                  ),
                )
              }
              onRemove={() => {
                onChange(draft.filter(({ key }) => key !== parameter.key));
                setExpanded(undefined);
                focus(`${prefix}-add`);
              }}
            />
          ))}
        </div>
      )}
      <div>
        <Button id={`${prefix}-add`} type="button" variant="outline" size="sm" onClick={add}>
          <PlusIcon data-icon="inline-start" /> Add parameter
        </Button>
      </div>
    </section>
  );
}

function ParameterEditor({
  id,
  parameter,
  open,
  onOpenChange,
  onChange,
  onRemove,
}: {
  id: string;
  parameter: ParameterDraft;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (change: Partial<ParameterDraft>) => void;
  onRemove: () => void;
}) {
  const { label, kind, choices, required, defaultChoices, defaultText } = parameter;
  const defaults = compileParameter(parameter).defaults.join(", ");
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;

  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <CollapsibleTrigger
        type="button"
        render={<RowItem size="sm" render={<button type="button" />} />}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1 text-left">
          <span className="truncate leading-snug font-medium">
            {label.trim() || "Untitled parameter"}
          </span>
          <span className="truncate text-muted-foreground">
            {kinds[kind]} · {required ? "Required" : "Optional"} ·{" "}
            {defaults ? `Default: ${defaults}` : "No default"}
          </span>
        </span>
        <Chevron aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-3 pt-3 pb-4">
          <CompactFieldGroup>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field className="min-w-0 sm:col-span-2">
                <FieldLabel htmlFor={`${id}-label`}>Label</FieldLabel>
                <Input
                  id={`${id}-label`}
                  value={label}
                  placeholder="e.g. Version bump"
                  onChange={(event) => onChange({ label: event.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-kind`}>Type</FieldLabel>
                <Select<Kind>
                  items={typeOptions}
                  value={kind}
                  onValueChange={(next) =>
                    next &&
                    onChange({
                      kind: next,
                      choices:
                        next !== "text" && !choices.length ? [choice(0), choice(1)] : choices,
                      defaultChoices:
                        next === "single" ? defaultChoices.slice(0, 1) : defaultChoices,
                    })
                  }
                >
                  <SelectTrigger id={`${id}-kind`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {typeOptions.map(({ value, label }) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
            {kind !== "text" && (
              <FieldSet className="max-w-lg">
                <FieldLegend variant="label">Choices</FieldLegend>
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1.5">
                    {choices.map(({ value, label }, index) => (
                      <div className="flex items-center gap-1.5" key={value}>
                        <Input
                          id={`${id}-choice-${value}`}
                          aria-label={`Choice ${index + 1}`}
                          placeholder={`Choice ${index + 1}`}
                          value={label}
                          onChange={(event) =>
                            onChange({
                              choices: choices.map((entry) =>
                                entry.value === value
                                  ? { value, label: event.target.value }
                                  : entry,
                              ),
                            })
                          }
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Remove choice ${index + 1}`}
                          onClick={() => {
                            onChange({
                              choices: choices.filter((entry) => entry.value !== value),
                              defaultChoices: defaultChoices.filter((key) => key !== value),
                            });
                            const neighbor = choices[index + 1] ?? choices[index - 1];
                            focus(neighbor ? `${id}-choice-${neighbor.value}` : `${id}-add`);
                          }}
                        >
                          <XIcon />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <div>
                    <Button
                      id={`${id}-add`}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const next = choice(Number(choices.at(-1)?.value ?? -1) + 1);
                        onChange({ choices: [...choices, next] });
                        focus(`${id}-choice-${next.value}`);
                      }}
                    >
                      <PlusIcon data-icon="inline-start" /> Add choice
                    </Button>
                  </div>
                </div>
              </FieldSet>
            )}
            <Field className="max-w-lg">
              <FieldLabel htmlFor={`${id}-default`}>
                {kind === "multiple" ? "Default choices" : "Default value"}
              </FieldLabel>
              {kind === "text" ? (
                <Textarea
                  id={`${id}-default`}
                  aria-describedby={required && !defaults ? `${id}-default-help` : undefined}
                  value={defaultText}
                  placeholder="No default"
                  onChange={(event) => onChange({ defaultText: event.target.value })}
                />
              ) : (
                <DefaultChoices
                  id={`${id}-default`}
                  choices={choices.filter(({ label }) => label.trim())}
                  multiple={kind === "multiple"}
                  selected={defaultChoices}
                  onChange={(next) => onChange({ defaultChoices: next })}
                  describedBy={required && !defaults ? `${id}-default-help` : undefined}
                />
              )}
              {required && !defaults && (
                <FieldDescription id={`${id}-default-help`}>
                  Without a default, this field must be filled in before queueing.
                </FieldDescription>
              )}
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Field orientation="horizontal" className="w-fit">
                <Checkbox
                  id={`${id}-required`}
                  checked={required}
                  onCheckedChange={(next) => onChange({ required: next })}
                />
                <FieldLabel htmlFor={`${id}-required`}>Required</FieldLabel>
              </Field>
              <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
                Remove parameter
              </Button>
            </div>
          </CompactFieldGroup>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function DefaultChoices({
  id,
  choices,
  multiple,
  selected,
  onChange,
  describedBy,
}: {
  id: string;
  choices: Choice[];
  multiple: boolean;
  selected: string[];
  onChange: (ids: string[]) => void;
  describedBy?: string;
}) {
  const options = choices.map(({ value, label }) => (
    <SelectItem key={value} value={value}>
      {label}
    </SelectItem>
  ));
  const trigger = (
    <SelectTrigger id={id} aria-describedby={describedBy}>
      <SelectValue placeholder="No default" />
    </SelectTrigger>
  );
  if (multiple)
    return (
      <Select<string, true>
        multiple
        items={choices}
        value={selected}
        onValueChange={onChange}
        disabled={!choices.length}
      >
        {trigger}
        <SelectContent alignItemWithTrigger={false}>
          <SelectGroup>{options}</SelectGroup>
        </SelectContent>
      </Select>
    );
  return (
    <Select
      items={[{ value: "", label: "No default" }, ...choices]}
      value={selected[0] ?? ""}
      onValueChange={(value) => onChange(value ? [value] : [])}
    >
      {trigger}
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          <SelectItem value="">No default</SelectItem>
          {options}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
