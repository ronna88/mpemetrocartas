import { useId, useMemo, useState } from 'react';
import { matchCompanies } from '../lib/letters';

const MAX_OPTIONS = 50;

/**
 * Type-to-filter company picker (Emitente / Destinatário). The list shows the
 * companies whose name contains the typed text; picking one filters the table.
 * @param {{
 *   label: string,
 *   companies: { key: string, label: string, count: number }[],
 *   selected: string,
 *   onChange: (key: string) => void
 * }} props
 */
export default function CompanyFilter({ label, companies, selected, onChange }) {
  const listId = useId();
  const selectedLabel = companies.find((company) => company.key === selected)?.label ?? '';
  const [text, setText] = useState(selectedLabel);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Show the chosen company's name again when the selection changes from outside (Limpar).
  const [shownSelection, setShownSelection] = useState(selected);
  if (shownSelection !== selected) {
    setShownSelection(selected);
    setText(selectedLabel);
  }

  const matches = useMemo(
    () => matchCompanies(companies, isOpen && text !== selectedLabel ? text : ''),
    [companies, isOpen, text, selectedLabel]
  );
  const options = matches.slice(0, MAX_OPTIONS);

  const choose = (company) => {
    setText(company?.label ?? '');
    setIsOpen(false);
    onChange(company?.key ?? '');
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setIsOpen(true);
      setActiveIndex((index) => Math.min(Math.max(index + step, 0), Math.max(options.length - 1, 0)));
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      if (options[activeIndex]) choose(options[activeIndex]);
    } else if (event.key === 'Escape' && isOpen) {
      setIsOpen(false);
      setText(selectedLabel);
    }
  };

  const handleBlur = () => {
    setIsOpen(false);
    if (text.trim() === '') {
      if (selected) choose(null);
      return;
    }
    setText(selectedLabel);
  };

  return (
    <div className="filters__field filters__field--company combo">
      <input
        className="filters__input"
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={isOpen && options[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        placeholder={label}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIsOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => setIsOpen(true)}
        onClick={() => setIsOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
      />
      {selected && (
        <button
          type="button"
          className="combo__clear"
          aria-label={`Limpar filtro de ${label.toLowerCase()}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => choose(null)}
        >
          ×
        </button>
      )}
      {isOpen && (
        <ul className="combo__list" id={listId} role="listbox" aria-label={label}>
          {options.length === 0 && <li className="combo__empty">Nenhuma empresa encontrada</li>}
          {options.map((company, index) => (
            <li
              key={company.key}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={company.key === selected}
              className={index === activeIndex ? 'combo__option active' : 'combo__option'}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(company)}
            >
              <span>{company.label}</span>
              <span className="combo__count">{company.count}</span>
            </li>
          ))}
          {matches.length > MAX_OPTIONS && (
            <li className="combo__empty">Digite para ver mais ({matches.length - MAX_OPTIONS} ocultas)</li>
          )}
        </ul>
      )}
    </div>
  );
}
