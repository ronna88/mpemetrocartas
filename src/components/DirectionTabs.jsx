import { Link } from 'react-router-dom';
import { ARCHIVE_DIRECTIONS, DIRECTIONS } from '../config/directions';

/**
 * Tabs that switch between sent (MPE → METRÔ) and received (METRÔ → MPE) letters,
 * within the current letters or within the archive.
 * @param {{ activeKey: string, isArchive?: boolean }} props
 */
export default function DirectionTabs({ activeKey, isArchive = false }) {
  const directions = isArchive ? ARCHIVE_DIRECTIONS : DIRECTIONS;
  return (
    <nav className="tabs" aria-label="Sentido das cartas">
      {Object.values(directions).map((direction) => {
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
