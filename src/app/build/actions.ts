"use server";

import { readdirSync, readFileSync, existsSync, statSync } from "fs";
import { buildHistoryDir } from "@/lib/paths";

export interface LogAttempt {
  number: number;
  approach: string;
  result: string;
  resultStatus: "success" | "failed" | "in_progress" | "unknown";
  details: string;
}

export interface TaskBuildLog {
  shortId: string;
  slug: string;
  title: string;
  attempts: LogAttempt[];
  lastModified: number;
}

function parseResultStatus(
  resultLine: string
): "success" | "failed" | "in_progress" | "unknown" {
  const lower = resultLine.toLowerCase();
  if (lower.includes("success")) return "success";
  if (lower.includes("fail")) return "failed";
  if (lower.includes("in progress")) return "in_progress";
  return "unknown";
}

function parseLogContent(content: string): { title: string; attempts: LogAttempt[] } {
  const titleMatch = content.match(/^#\s+(?:[A-Z]{2,5}-)?T\d+\s+—\s+(.+)/m);
  const title = titleMatch ? titleMatch[1].trim() : "";

  const attempts: LogAttempt[] = [];
  const attemptSections = content.split(/^##\s+Attempt\s+(\d+)/m);

  for (let i = 1; i < attemptSections.length; i += 2) {
    const number = parseInt(attemptSections[i], 10);
    const section = attemptSections[i + 1] || "";

    const approachMatch = section.match(
      /\*\*Approach:\*\*\s*([\s\S]*?)(?=\*\*Result:\*\*|$)/
    );
    const approach = approachMatch ? approachMatch[1].trim() : "";

    const resultMatch = section.match(/\*\*Result:\*\*\s*(.+)/);
    const resultLine = resultMatch ? resultMatch[1].trim() : "";
    const resultStatus = parseResultStatus(resultLine);

    const resultIdx = section.indexOf("**Result:**");
    let details = "";
    if (resultIdx !== -1) {
      const afterResult = section.slice(resultIdx);
      const firstNewline = afterResult.indexOf("\n");
      if (firstNewline !== -1) {
        details = afterResult.slice(firstNewline + 1).trim();
      }
    }

    attempts.push({ number, approach, result: resultLine, resultStatus, details });
  }

  return { title, attempts };
}

export async function fetchBuildHistory(): Promise<TaskBuildLog[]> {
  try {
    const dir = buildHistoryDir();
    if (!existsSync(dir)) return [];

    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    const logs: TaskBuildLog[] = [];

    for (const file of files) {
      const match = file.match(/^((?:[A-Z]{2,5}-)?T\d+)-(.+)\.md$/);
      if (!match) continue;

      const shortId = match[1];
      const slug = match[2];
      const filePath = `${dir}/${file}`;
      const content = readFileSync(filePath, "utf-8");
      const { title, attempts } = parseLogContent(content);

      // Only include tasks that have at least one attempt
      if (attempts.length === 0) continue;

      const stat = statSync(filePath);
      logs.push({
        shortId,
        slug,
        title,
        attempts,
        lastModified: stat.mtimeMs,
      });
    }

    // Sort by most recently modified first
    logs.sort((a, b) => b.lastModified - a.lastModified);

    return logs;
  } catch {
    return [];
  }
}
