import { Link } from 'react-router-dom';
import { DIRECTIONS } from '../config/directions';

/**
 * Tabs that switch between sent (MPE → METRÔ) and received (METRÔ → MPE) letters.
 * @param {{ activeKey: 'mpe' | 'metro' }} props
 */
export default function DirectionTabs({ activeKey }) {
  return (
    <nav className="tabs" aria-label="Sentido das cartas">
      {Object.values(DIRECTIONS).map((direction) => {
        const isActive = direction.key === activeKey;
        return (
          <Link
            key={direction.key}
            to={direction.path}
            className={isActive ? 'tab active' : 'tab'}
            aria-current={isActive ? 'page' : undefined}
          >
            <span className="tab__kicker">{direction.kicker}</span>
            <span className="tab__title">{direction.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}
