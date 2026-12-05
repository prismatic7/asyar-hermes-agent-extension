import { ExtensionContext } from 'asyar-sdk/worker';
import {
  ExecResult,
  execSh,
  firstLine,
  homeDir,
  serveCommands,
} from './kit';
import manifest from '../manifest.json';

/**
 * Hermes Agent from the search bar.
 *
 * The binary lives under the operator's home (`~/.hermes`), so the host will not
 * auto-trust it for a direct spawn; every call goes through `execSh`, which
 * quotes each argv element. All output here is human-formatted text, so each
 * handler collapses the useful lines into one HUD line rather than parsing a
 * schema.
 */

const EXT_ID = 'com.prismatic7.hermes-agent';

const context = new ExtensionContext();

async function hermes(args: string[], timeoutMs = 20_000): Promise<ExecResult> {
  // `homeDir` resolves the operator's home on first use; the path is relative to
  // it, not to this machine's user.
  return execSh(context, `${await homeDir(context)}/.hermes/hermes-agent/.hermes/bin/hermes`, args, {
    timeoutMs,
  });
}

/** Lines that carry information: no box-drawing frame, no blanks, no seal noise. */
function informative(stdout: string): string[] {
  return stdout
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^[┌└│─┐┘├┤┬┴┼]/.test(line))
    .filter((line) => !/^Vaultwarden: applied/.test(line));
}

function clip(text: string, max: number): string {
  const value = text.replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

serveCommands(context, EXT_ID, manifest, {
  'status': async () => {
    const result = await hermes(['status']);
    const lines = informative(result.stdout);
    if (result.code !== 0 && lines.length === 0) throw new Error(firstLine(result.stderr, `hermes status exited ${result.code}`));
    const model = lines.find((line) => line.startsWith('Model:'));
    const gateway = lines.find((line) => line.startsWith('Gateway:'));
    const jobs = lines.find((line) => line.startsWith('Jobs:'));
    const summary = [model, gateway, jobs].filter(Boolean).join(' · ');
    return clip(summary || lines.slice(0, 2).join(' · ') || `hermes status exited ${result.code}`, 199);
  },

  'gateway': async () => {
    const result = await hermes(['gateway', 'status']);
    const lines = informative(result.stdout);
    const supervised = lines.find((line) => /supervised by launchd|Gateway is (running|stopped)/i.test(line));
    const line = supervised ?? lines[0] ?? '';
    if (result.code !== 0 && !line) throw new Error(firstLine(result.stderr, `hermes gateway status exited ${result.code}`));
    return clip(line.replace(/^[✓✗⚠]\s*/, ''), 199);
  },

  'doctor': async () => {
    const result = await hermes(['doctor'], 60_000);
    const lines = informative(result.stdout);
    // The numbered list under "Found N issue(s)" is the actionable set; the ⚠
    // lines above it include optional extras that are not problems.
    const counted = lines.findIndex((line) => /Found \d+ issue/.test(line));
    const first = counted >= 0 ? lines.slice(counted + 1).find((line) => /^\d+\./.test(line)) : undefined;
    if (result.code === 0 && !first) return 'doctor: no problems reported';
    const problem = first ?? lines.find((line) => /^[✗⚠]/.test(line));
    if (!problem) return clip(`doctor exited ${result.code}`, 199);
    return clip(problem.replace(/^\d+\.\s*/, ''), 199);
  },

  'cron': async () => {
    const result = await hermes(['cron', 'list']);
    const lines = informative(result.stdout);
    if (result.code !== 0 && lines.length === 0) throw new Error(firstLine(result.stderr, `hermes cron list exited ${result.code}`));
    const names = lines.filter((line) => line.startsWith('Name:')).map((line) => line.slice(5).trim());
    if (names.length === 0) return 'no cron jobs';
    const first = names[0];
    return `${names.length} cron jobs · ${clip(first, 150)}`;
  },

  'projects': async () => {
    const result = await hermes(['project', 'list']);
    const lines = informative(result.stdout);
    if (result.code !== 0 && lines.length === 0) throw new Error(firstLine(result.stderr, `hermes project list exited ${result.code}`));
    if (/^No projects/i.test(lines[0] ?? '')) return 'no projects';
    return clip(`${lines.length} projects · ${lines.slice(0, 2).join(', ')}`, 199);
  },

  'restart': async () => {
    const result = await hermes(['gateway', 'restart'], 60_000);
    const lines = [...informative(result.stdout), ...informative(result.stderr)];
    const line = lines.find((l) => /restart|started|stopped|running|error/i.test(l)) ?? '';
    if (result.code !== 0) throw new Error(clip(line || `hermes gateway restart exited ${result.code}`, 180));
    return clip(`gateway restarted${line ? ` · ${line}` : ''}`, 199);
  },
});
