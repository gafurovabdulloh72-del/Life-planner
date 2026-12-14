/** Qaysi model ishlatilishini bitta joydan boshqarish. */
import * as gemini from './gemini.js';
import * as claude from './claude.js';

export async function transcribe(cfg, audio) {
  switch (cfg.transcribeProvider) {
    case 'gemini': return gemini.transcribe(cfg, audio);
    case 'elevenlabs': {
      const { transcribe: el } = await import('./elevenlabs.js');
      return el(cfg, audio);
    }
    default: throw new Error(`Noma’lum ovoz provayderi: ${cfg.transcribeProvider}`);
  }
}

export async function generateJson(cfg, args) {
  switch (cfg.interpretProvider) {
    case 'gemini': return gemini.generateJson(cfg, args);
    case 'claude': return claude.generateJson(cfg, args);
    default: throw new Error(`Noma’lum matn provayderi: ${cfg.interpretProvider}`);
  }
}

/** Sozlama shu provayderlar uchun yetarlimi? */
export function requiredKeys(cfg) {
  const need = [];
  if (cfg.transcribeProvider === 'gemini' || cfg.interpretProvider === 'gemini') need.push(['geminiKey', 'GEMINI_API_KEY']);
  if (cfg.interpretProvider === 'claude') need.push(['claudeKey', 'ANTHROPIC_API_KEY']);
  if (cfg.transcribeProvider === 'elevenlabs') need.push(['elevenKey', 'ELEVENLABS_API_KEY']);
  return need;
}
