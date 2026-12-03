import { XIcon } from "lucide-react";
import { useEffect, useState, type ClipboardEvent } from "react";
import { api, type Act } from "@/api";
import { DEMO } from "@/demo";
import { TIERS, type Tier } from "@/backend/types.ts";
import type { AgentImage } from "@/components/soleone/agent";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { repoName } from "@/format";
import { readImage } from "@/lib/readImage";
import { TierBadge } from "@/TierBadge";

export function jobRepo(
  repos: readonly string[],
  defaultRepo: string | null,
  chosenRepo?: string,
): string {
  return chosenRepo ?? (defaultRepo !== null && repos.includes(defaultRepo) ? defaultRepo : "");
}

/** Queues one job of the user's own: a prompt for a tier, in a repo, without workwork. */
export function NewJobForm({
  act,
  defaultRepo,
  onQueued,
}: {
  act: Act;
  defaultRepo: string | null;
  onQueued: () => void;
}) {
  const [repos, setRepos] = useState<string[]>([]);
  const [chosenRepo, setChosenRepo] = useState<string>();
  const repo = jobRepo(repos, defaultRepo, chosenRepo);
  const [tier, setTier] = useState<Tier>("builder");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [images, setImages] = useState<AgentImage[]>([]);
  const [reading, setReading] = useState(0);
  const [pasteError, setPasteError] = useState<string>();
  const [machine, setMachine] = useState(false);

  useEffect(() => {
    void api.candidates().then((listing) => setRepos(listing.repos));
  }, []);

  async function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = [...event.clipboardData.files].filter((file) => file.type.startsWith("image/"));
    if (!files.length) return;
    event.preventDefault();
    setPasteError(undefined);
    if (files.some((file) => !/^image\/(png|jpeg|gif|webp)$/.test(file.type))) {
      setPasteError("Paste a PNG, JPEG, GIF, or WebP image.");
      return;
    }
    setReading((count) => count + 1);
    try {
      const pasted = await Promise.all(files.map(readImage));
      setImages((previous) => [...previous, ...pasted]);
    } catch {
      setPasteError("Could not read the pasted image.");
    } finally {
      setReading((count) => count - 1);
    }
  }

  const submit = () =>
    act(async () => {
      await api.ownJob({ repo, tier, title, prompt, machine, images });
      onQueued();
    });

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        One task of your own, for a single agent. It goes into your picks, ahead of auto jobs.
      </p>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Repo</FieldLabel>
            <Select
              items={repos.map((path) => ({ value: path, label: repoName(path) }))}
              value={repo}
              onValueChange={(value) => setChosenRepo(value ?? "")}
            >
              <SelectTrigger aria-label="Repo">
                <SelectValue placeholder="Pick a repo" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {repos.map((path) => (
                  <SelectItem key={path} value={path}>
                    {repoName(path)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Tier</FieldLabel>
            <Select
              items={TIERS.map((value) => ({ value, label: <TierBadge tier={value} /> }))}
              value={tier}
              onValueChange={(value) => value && setTier(value)}
            >
              <SelectTrigger aria-label="Tier">
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {TIERS.map((value) => (
                  <SelectItem key={value} value={value}>
                    <TierBadge tier={value} />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="job-title">Title</FieldLabel>
          <Input
            id="job-title"
            placeholder="The prompt's first line"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="job-prompt">Prompt</FieldLabel>
          <Textarea
            id="job-prompt"
            autoFocus
            className="min-h-64"
            placeholder="What to do, where, how to check it, and what not to touch."
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onPaste={paste}
          />
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {images.map((image, index) => (
                <div key={index} className="relative">
                  <img
                    src={`data:${image.mimeType};base64,${image.data}`}
                    alt={`Attached image ${index + 1}`}
                    className="size-14 rounded-md border object-cover"
                  />
                  <Button
                    variant="secondary"
                    size="icon-xs"
                    className="absolute -top-1.5 -right-1.5"
                    aria-label={`Remove image ${index + 1}`}
                    onClick={() =>
                      setImages((previous) => previous.filter((each) => each !== image))
                    }
                  >
                    <XIcon />
                  </Button>
                </div>
              ))}
            </div>
          )}
          <FieldDescription>
            {DEMO
              ? "Saved in this sample queue until you reload. Nothing will run."
              : "Markdown. Paste images here to attach them to the prompt."}
          </FieldDescription>
          {pasteError && <FieldDescription role="alert">{pasteError}</FieldDescription>}
        </Field>
        {!DEMO && (
          <Field orientation="horizontal">
            <Switch id="job-machine" checked={machine} onCheckedChange={setMachine} />
            <FieldLabel htmlFor="job-machine">
              Changes things outside its worktree, so it runs while no other job does
            </FieldLabel>
          </Field>
        )}
        <div className="flex justify-end">
          <Button disabled={!repo || !prompt.trim() || reading > 0} onClick={submit}>
            Queue it
          </Button>
        </div>
      </FieldGroup>
    </div>
  );
}
