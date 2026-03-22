import { NextResponse } from "next/server";
import { readdirSync, readFileSync, existsSync } from "fs";
import { buildHistoryDir } from "@/lib/paths";

export interface LogAttempt {
  number: number;
  approach: string;
  result: string;
  resultStatus: "success" | "failed" | "in_progress" | "unknown";
  details: string;
}

export interface TaskLog {
  shortId: string;
  slug: string;
  title: string;
  attempts: LogAttempt[];
  raw: string;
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
  // Extract title from first line: # T042 — Build logs viewer page
  const titleMatch = content.match(/^#\s+(?:[A-Z]{2,5}-)?T\d+\s+—\s+(.+)/m);
  const title = titleMatch ? titleMatch[1].trim() : "";

  const attempts: LogAttempt[] = [];

  // Split on attempt headers: ## Attempt N
  const attemptSections = content.split(/^##\s+Attempt\s+(\d+)/m);

  // attemptSections[0] is content before first attempt
  // then alternates: [number, content, number, content, ...]
  for (let i = 1; i < attemptSections.length; i += 2) {
    const number = parseInt(attemptSections[i], 10);
    const section = attemptSections[i + 1] || "";

    // Extract approach
    const approachMatch = section.match(/\*\*Approach:\*\*\s*([\s\S]*?)(?=\*\*Result:\*\*|$)/);
    const approach = approachMatch ? approachMatch[1].trim() : "";

    // Extract result line and everything after it
    const resultMatch = section.match(/\*\*Result:\*\*\s*(.+)/);
    const resultLine = resultMatch ? resultMatch[1].trim() : "";
    const resultStatus = parseResultStatus(resultLine);

    // Details: everything after the Result line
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

export async function GET(): Promise<NextResponse> {
  try {
    const logsDirPath = buildHistoryDir();
    if (!existsSync(logsDirPath)) {
      return NextResponse.json({ logs: [] });
    }

    const files = readdirSync(logsDirPath).filter((f) => f.endsWith(".md"));
    const logs: TaskLog[] = [];

    for (const file of files) {
      const match = file.match(/^((?:[A-Z]{2,5}-)?T\d+)-(.+)\.md$/);
      if (!match) continue;

      const shortId = match[1];
      const slug = match[2];
      const content = readFileSync(`${logsDirPath}/${file}`, "utf-8");
      const { title, attempts } = parseLogContent(content);

      logs.push({ shortId, slug, title, attempts, raw: content });
    }

    // Sort by T-number (extract digits after the T, handling optional prefix like PUB-T001)
    logs.sort((a, b) => {
      const aNum = parseInt(a.shortId.match(/T(\d+)$/)?.[1] ?? "0", 10);
      const bNum = parseInt(b.shortId.match(/T(\d+)$/)?.[1] ?? "0", 10);
      return aNum - bNum;
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("[api/logs] Error reading logs:", error);
    return NextResponse.json({ logs: [], error: "Failed to read log files" }, { status: 500 });
  }
}
