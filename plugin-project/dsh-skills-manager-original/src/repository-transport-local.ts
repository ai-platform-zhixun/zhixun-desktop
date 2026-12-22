import type { RepositoryInput, RepositorySource } from "./types.js";
import type { fetchGitRepository as upstreamFetch, probeGitRemote as upstreamProbe } from "./repository-git.js";

function unavailable(): never {
  throw Object.assign(new Error("智询技能管理器仅使用本地文件。"), {
    code: "error.repo.offline",
    statusCode: 403,
  });
}

export function parseGitUrl(_input?: RepositoryInput): RepositorySource {
  return unavailable();
}

export const fetchGitRepository: typeof upstreamFetch = async () => unavailable();
export const probeGitRemote: typeof upstreamProbe = async () => unavailable();
