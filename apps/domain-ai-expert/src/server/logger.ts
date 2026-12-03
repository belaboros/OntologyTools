// Logging through one place that redacts the API key's value, whatever the message (AC-21).
export interface Logger {
  debug(message: string): void;
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

const LEVELS = ["debug", "info", "warn", "error"] as const;

export function createLogger(env: Readonly<Record<string, string | undefined>>, sink: (line: string) => void = (l) => console.error(l)): Logger {
  const secret = env.ANTHROPIC_API_KEY?.trim();
  const min = Math.max(0, LEVELS.indexOf((env.LOG_LEVEL?.trim().toLowerCase() ?? "info") as (typeof LEVELS)[number]));
  const redact = (text: string): string => (secret && secret.length >= 8 ? text.split(secret).join("[redacted]") : text);
  const at = (level: (typeof LEVELS)[number]) => (message: string) => {
    if (LEVELS.indexOf(level) >= min) sink(redact(`domain-ai-expert ${level}: ${message}`));
  };
  return { debug: at("debug"), info: at("info"), warn: at("warn"), error: at("error") };
}
