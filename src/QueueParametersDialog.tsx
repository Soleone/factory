import { useId, useState, type FormEvent } from "react";
import type { Act } from "@/api";
import type { Blueprint, BlueprintParameter, BlueprintValues } from "@/backend/types.ts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TabbedDialogContent } from "@/components/variants/dialog";
import { CompactFieldGroup } from "@/components/variants/field";

export function QueueParametersDialog({
  blueprints,
  description,
  act,
  onClose,
  onQueue,
}: {
  blueprints: Blueprint[];
  description: string;
  act: Act;
  onClose: () => void;
  onQueue: (values: BlueprintValues) => Promise<unknown>;
}) {
  const id = useId();
  const [values, setValues] = useState<BlueprintValues>(() =>
    Object.fromEntries(
      blueprints.map(({ name, parameters }) => [
        name,
        Object.fromEntries((parameters ?? []).map(({ label, defaults }) => [label, defaults])),
      ]),
    ),
  );
  const [attempted, setAttempted] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const [error, setError] = useState<string>();
  const missing = (name: string, parameter: BlueprintParameter) =>
    parameter.required && !values[name][parameter.label].some((value) => value.trim());

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (queuing) return;
    setAttempted(true);
    for (const [group, { name, parameters }] of blueprints.entries()) {
      const index = parameters?.findIndex((parameter) => missing(name, parameter)) ?? -1;
      if (index !== -1) {
        document.getElementById(`${id}-${group}-${index}`)?.focus();
        return;
      }
    }
    const clean = Object.fromEntries(
      Object.entries(values).map(([name, byLabel]) => [
        name,
        Object.fromEntries(
          Object.entries(byLabel).map(([label, entries]) => [
            label,
            entries.map((value) => value.trim()).filter(Boolean),
          ]),
        ),
      ]),
    );
    setQueuing(true);
    setError(undefined);
    await act(async () => {
      try {
        await onQueue(clean);
        onClose();
      } catch (failure) {
        setError((failure as Error).message);
        setQueuing(false);
      }
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !queuing && onClose()}>
      <TabbedDialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configure parameters</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="-m-1 min-h-0 overflow-y-auto p-1 [scrollbar-gutter:stable]">
          <form id={id} onSubmit={(event) => void submit(event)}>
            <FieldGroup>
              {blueprints.map(({ name, description, parameters }, group) => (
                <FieldSet key={name}>
                  {blueprints.length > 1 && <FieldLegend>{description || name}</FieldLegend>}
                  <CompactFieldGroup>
                    {parameters?.map((parameter, index) => (
                      <ParameterInput
                        key={parameter.label}
                        id={`${id}-${group}-${index}`}
                        parameter={parameter}
                        selected={values[name][parameter.label]}
                        invalid={attempted && missing(name, parameter)}
                        onChange={(next) =>
                          setValues((current) => ({
                            ...current,
                            [name]: { ...current[name], [parameter.label]: next },
                          }))
                        }
                      />
                    ))}
                  </CompactFieldGroup>
                </FieldSet>
              ))}
            </FieldGroup>
          </form>
        </div>
        <DialogFooter className="shrink-0 flex-wrap max-sm:flex-row max-sm:justify-end">
          {error && (
            <p role="alert" className="basis-full text-sm text-destructive">
              {error}
            </p>
          )}
          <Button variant="outline" disabled={queuing} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={id} disabled={queuing}>
            {queuing ? "Queueing…" : "Queue"}
          </Button>
        </DialogFooter>
      </TabbedDialogContent>
    </Dialog>
  );
}

function ParameterInput({
  id,
  parameter,
  selected,
  invalid,
  onChange,
}: {
  id: string;
  parameter: BlueprintParameter;
  selected: string[];
  invalid: boolean;
  onChange: (values: string[]) => void;
}) {
  const { label, options, kind, required } = parameter;
  const title = (
    <>
      {label}{" "}
      <span className="font-normal text-muted-foreground">
        ({required ? "required" : "optional"})
      </span>
    </>
  );
  const error = invalid ? `${id}-error` : undefined;
  if (kind === "multiple")
    return (
      <FieldSet aria-describedby={error} aria-invalid={invalid}>
        <FieldLegend variant="label">{title}</FieldLegend>
        <div className="flex flex-col gap-2">
          {options.map((option, index) => {
            const choice = index === 0 ? id : `${id}-${index}`;
            return (
              <Field orientation="horizontal" key={option}>
                <Checkbox
                  id={choice}
                  checked={selected.includes(option)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked
                        ? [...selected, option]
                        : selected.filter((value) => value !== option),
                    )
                  }
                />
                <FieldLabel htmlFor={choice}>{option}</FieldLabel>
              </Field>
            );
          })}
          {invalid && <FieldError id={error}>Choose at least one option.</FieldError>}
        </div>
      </FieldSet>
    );
  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{title}</FieldLabel>
      {kind === "single" ? (
        <Select
          items={[
            ...(!required ? [{ label: "No selection", value: "" }] : []),
            ...options.map((value) => ({ label: value, value })),
          ]}
          value={selected[0] ?? (required ? null : "")}
          onValueChange={(value) => onChange(value ? [value] : [])}
        >
          <SelectTrigger
            id={id}
            aria-required={required}
            aria-invalid={invalid}
            aria-describedby={error}
          >
            <SelectValue placeholder="Choose an option" />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {!required && <SelectItem value="">No selection</SelectItem>}
              {options.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      ) : (
        <Textarea
          id={id}
          value={selected[0] ?? ""}
          aria-required={required}
          aria-invalid={invalid}
          aria-describedby={error}
          onChange={(event) => onChange([event.target.value])}
        />
      )}
      {invalid && (
        <FieldError id={error}>
          {kind === "text" ? "Enter a value." : "Choose one option."}
        </FieldError>
      )}
    </Field>
  );
}
