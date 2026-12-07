import { describe, expect, it } from 'vitest';
import { parseReading } from '../core/vision';

describe('parseReading', () => {
  it('liest JSON mit Umgebungstext', () => {
    const r = parseReading('Hier:\n{"placement":"4k3/8/8/8/8/8/8/R3K2R w KQ","side_to_move":"b","context":"bot_game","confidence":"high","notes":""}');
    expect(r.placement).toBe('4k3/8/8/8/8/8/8/R3K2R');
    expect(r.sideToMove).toBe('b');
    expect(r.castling).toBe('KQ');
    expect(r.context).toBe('bot_game');
  });
  it('fällt bei Unbekanntem auf sichere Werte zurück', () => {
    const r = parseReading('{"placement":"8/8/8/8/8/8/8/8","context":"quatsch","confidence":"???"}');
    expect(r.context).toBe('unknown');
    expect(r.confidence).toBe('low');
    expect(r.sideToMove).toBe('unknown');
  });
  it('wirft ohne JSON', () => {
    expect(() => parseReading('kein json')).toThrow();
  });
});
