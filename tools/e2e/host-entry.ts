/**
 * A host page for the browser test of "Operace 2007" (game.e2e.mjs): one LocalSession with the
 * board and four phones side by side, a small quiz set, stand-ins for `ai.tokenize` and `ai.embed` (no
 * 320 MB model in a test): a text with "auto" is the vector of the test data's row 3, anything
 * else the vector of row 0 – so the test knows what the radar must find.
 */
import { LocalSession, loadPluginFromHtml, mountPlugin, type ServiceHandler } from '@memizy/host-sdk';

declare global {
  interface Window {
    runGame(html: string, options: { players: { id: string; name: string }[]; settings: Record<string, unknown>; noSet?: boolean; set?: unknown; boardWidth?: number; phoneWidth?: number }): Promise<void>;
    /** In the preview (tools/preview.mjs) the real models run in Node behind these. */
    nodeEmbed?: (texts: string[]) => Promise<number[][]>;
    nodeTokenize?: (text: string) => Promise<{ count: number; ids: number[]; pieces: { text: string; count: number }[] }>;
    sessionEvents: string[];
    embedCalls: number;
    tokenizeCalls: number;
    embedTexts: string[];
  }
}

window.sessionEvents = [];
window.embedCalls = 0;
window.tokenizeCalls = 0;
window.embedTexts = [];
const DIM = 8;

const embed: ServiceHandler = async (payload) => {
  const request = payload as { op?: string; texts?: string[] };
  if (request.op === 'status') return { ready: true, progress: 1, error: null };
  if (window.nodeEmbed) return { model: 'siglip2-base-text', dim: 768, vectors: await window.nodeEmbed(request.texts ?? []) };
  window.embedCalls++;
  window.embedTexts.push(...(request.texts ?? []));
  await new Promise((resolve) => setTimeout(resolve, 200));
  return {
    model: 'siglip2-base-text',
    dim: DIM,
    vectors: (request.texts ?? []).map((t) => Array.from({ length: DIM }, (_, i) => (i === (/auto/i.test(t) ? 3 : 0) ? 1 : 0))),
  };
};

/** A stand-in tokenizer: pieces of three characters, a new line always alone (as the real one
 * keeps a word's tokens apart from a new line after letters), so batched words split back. */
const tokenize: ServiceHandler = async (payload) => {
  const request = payload as { op?: string; text?: string };
  if (request.op === 'status') return { ready: true, progress: 1, error: null };
  const text = request.text ?? '';
  if (window.nodeTokenize) return { model: 'gpt-4o-tokenizer', ...(await window.nodeTokenize(text)) };
  window.tokenizeCalls++;
  const pieces = (text.match(/\n|[^\n]{1,3}/g) ?? []).map((t) => ({ text: t, count: 1 }));
  return { model: 'gpt-4o-tokenizer', count: pieces.length, ids: pieces.map((_, i) => i), pieces };
};

const uuid = (n: number) => `0192f0c4-0000-7000-8000-${String(n).padStart(12, '0')}`;
const question = (n: number, tier: number, text: string, right: string, wrong: string) => ({
  id: uuid(n),
  type: 'mcq-single',
  question: text,
  options: [
    { id: `o${n}a`, text: right },
    { id: `o${n}b`, text: wrong },
  ],
  correctId: `o${n}a`,
  explanation: `Vysvětlení ${n}: správně je ${right}.`,
  tags: [`obtiznost-${tier}`],
});
const quizSet = {
  version: '1.0',
  meta: { id: uuid(999), language: 'cs', title: 'Šifry', createdAt: '2026-12-02T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z' },
  items: [question(1, 1, 'Lehká A?', 'Ano A', 'Ne A'), question(2, 1, 'Lehká B?', 'Ano B', 'Ne B'), question(3, 2, 'Střední?', 'Ano C', 'Ne C'), question(4, 3, 'Těžká?', 'Ano D', 'Ne D')],
};

window.runGame = async (html, { players: list, settings, noSet, set, boardWidth = 1280, phoneWidth = 380 }) => {
  const loaded = loadPluginFromHtml(html);
  if (!loaded.success) throw new Error(loaded.errors.join('; '));
  const players = list.map((p) => ({ ...p, isHost: false, connected: true }));
  const session = new LocalSession({ plugin: loaded.plugin, set: (set ?? (noSet ? { ...quizSet, items: [] } : quizSet)) as never, mode: 'multiplayer', hostAs: 'presenter', players, settings, locale: 'cs', services: { 'ai.embed': embed, 'ai.tokenize': tokenize } });
  session.on((e) => window.sessionEvents.push(e.type === 'pluginError' || e.type === 'rejected' ? `${e.type}:${JSON.stringify(e).slice(0, 400)}` : e.type));
  const app = document.getElementById('app')!;
  app.style.display = 'grid';
  app.style.gridTemplateColumns = `${boardWidth}px repeat(${players.length}, ${phoneWidth}px)`;
  for (const address of ['board', ...players.map((p) => p.id)]) {
    const box = document.createElement('div');
    box.id = 'dev-' + address;
    box.style.height = address === 'board' ? `${Math.round((boardWidth * 9) / 16)}px` : '1100px';
    box.style.borderRight = '2px solid #000';
    app.appendChild(box);
    await mountPlugin(session, address, box);
  }
  await session.start();
};
