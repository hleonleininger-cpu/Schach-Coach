import type { Color, PieceType } from '../../core/board';

// Figurensatz "cburnett" von Colin M. L. Burnett (BSD / GPL / CC BY-SA, Nutzung unter BSD, Namensnennung in den Einstellungen).
const files = import.meta.glob('../assets/pieces/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export function pieceUrl(color: Color, type: PieceType): string {
  const key = `../assets/pieces/${color}${type.toUpperCase()}.svg`;
  return files[key];
}
