import { Hub } from './Hub';
import { Insights } from './Insights';
import { Review } from './Review';
import { Brett } from './Brett';
import { Training } from './Training';
import { Tabs } from './shared';

export function Analyse({ params }: { params: string[] }) {
  switch (params[0]) {
    case 'partie':
      return <Review key={params[1]} id={decodeURIComponent(params[1] ?? '')} />;
    case 'insights':
      return <Insights />;
    case 'training':
      return <Training params={params.slice(1)} />;
    case 'brett':
      return (
        <div>
          <div class="page" style={{ paddingBottom: 0 }}>
            <Tabs active="brett" />
          </div>
          <Brett />
        </div>
      );
    default:
      return <Hub />;
  }
}
