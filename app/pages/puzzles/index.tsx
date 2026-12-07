import { Custom, Missed } from './Custom';
import { Daily } from './Daily';
import { Hub } from './Hub';
import { Rated } from './Rated';
import { Rush } from './Rush';
import type { RushMode } from '../../../core/rush';

export function Puzzles({ params }: { params: string[] }) {
  switch (params[0]) {
    case 'rated':
      return <Rated />;
    case 'rush':
      return <Rush key={params[1]} mode={(['3', '5', 'survival'].includes(params[1]) ? params[1] : '3') as RushMode} />;
    case 'daily':
      return <Daily />;
    case 'custom':
      return <Custom />;
    case 'missed':
      return <Missed />;
    default:
      return <Hub />;
  }
}
