import { expect, test } from "vite-plus/test";
import { jobRepo } from "./NewJobForm.tsx";

const factory = "/src/factory";
const kit = "/src/kit";
const repos = [factory, kit];

test("page.job-repo: the available filtered project is the default, not a restriction", () => {
  expect(jobRepo([], factory)).toBe("");
  expect(jobRepo(repos, factory)).toBe(factory);
  expect(jobRepo(repos, factory, kit)).toBe(kit);
  expect(jobRepo(repos, factory, "")).toBe("");
});

test("page.job-repo: All projects and history-only projects leave Repo blank", () => {
  expect(jobRepo(repos, null)).toBe("");
  expect(jobRepo(repos, "/archive/factory")).toBe("");
});
