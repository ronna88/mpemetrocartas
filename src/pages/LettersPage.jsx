import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import DirectionTabs from '../components/DirectionTabs';
import FiltersBar from '../components/FiltersBar';
import LetterDrawer from '../components/LetterDrawer';
import LettersTable from '../components/LettersTable';
import Pagination from '../components/Pagination';
import SummaryLine from '../components/SummaryLine';
import { useFileUrls } from '../hooks/useFileUrls';
import { useLetters } from '../hooks/useLetters';
import { deleteLetter, replaceLetterFile } from '../services/letterRepository';
import { useAuth } from '../services/auth';

const PDF_MIME = 'application/pdf';

/**
 * Letters of one direction: tabs, summary, filters, table and the form panel.
 * @param {{
 *   direction: import('../config/directions').Direction,
 *   startWithNewLetter?: boolean
 * }} props
 */
export default function LettersPage({ direction, startWithNewLetter = false }) {
  const { role } = useAuth();
  const isEditor = role === 'editor';
  const navigate = useNavigate();
  const letters = useLetters(direction);
  const pageIds = letters.page.items.map((letter) => letter.id);
  const fileUrls = useFileUrls(pageIds, letters.idsWithFile);
  const [editing, setEditing] = useState(null);

  const isCreating = startWithNewLetter && isEditor;
  const isDrawerOpen = isCreating || editing !== null;

  const closeDrawer = () => {
    setEditing(null);
    if (startWithNewLetter) navigate(direction.path, { replace: true });
  };

  const handleSaved = () => {
    closeDrawer();
    letters.reload();
  };

  const handleDelete = async (letter) => {
    const label = letter.letterNumber || 'sem número';
    const confirmed = window.confirm(
      `Excluir a carta ${label}? O PDF anexado também será apagado.`
    );
    if (!confirmed) return;
    try {
      await deleteLetter(direction, letter.id);
      toast.success(`Carta ${label} excluída.`);
      letters.reload();
    } catch (error) {
      console.error('Erro ao excluir a carta:', error);
      toast.error('Não foi possível excluir a carta. Tente de novo.');
    }
  };

  const handleAttach = async (letter, file) => {
    if (file.type !== PDF_MIME) {
      toast.error('Anexe apenas arquivos PDF.');
      return;
    }
    try {
      await replaceLetterFile(letter.id, file);
      toast.success('PDF anexado.');
      letters.reload();
    } catch (error) {
      console.error('Erro ao anexar o PDF:', error);
      toast.error('Não foi possível anexar o PDF. Tente de novo.');
    }
  };

  const handleClearFilters = (period) => {
    letters.applySearch('');
    letters.applyPeriod(period);
    letters.clearQuickFilter();
    letters.applyCompany('');
  };

  return (
    <main className="page letters">
      <div className="letters__top">
        <DirectionTabs activeKey={direction.key} />
        {isEditor && (
          <Link className="btn btn--primary letters__new" to={direction.newPath}>
            + Registrar carta
          </Link>
        )}
      </div>

      <SummaryLine
        summary={letters.summary}
        period={letters.period}
        searchText={letters.searchText}
        isLoading={letters.isLoading}
        quickFilter={letters.quickFilter}
        onQuickFilter={letters.toggleQuickFilter}
      />

      <FiltersBar
        period={letters.period}
        searchText={letters.searchText}
        onPeriodChange={letters.applyPeriod}
        onSearch={letters.applySearch}
        onClear={handleClearFilters}
        companyLabel={direction.companyLabel}
        companies={letters.companies}
        selectedCompany={letters.selectedCompany}
        onCompanyChange={letters.applyCompany}
      />

      <LettersTable
        direction={direction}
        letters={letters.page.items}
        isLoading={letters.isLoading}
        hasFailed={letters.hasFailed}
        fileUrls={fileUrls}
        isEditor={isEditor}
        onRetry={letters.reload}
        onEdit={setEditing}
        onDelete={handleDelete}
        onAttach={handleAttach}
      />

      <Pagination
        page={letters.page}
        onPrevious={() => letters.goToPage(letters.page.index - 1)}
        onNext={() => letters.goToPage(letters.page.index + 1)}
      />

      {isDrawerOpen && (
        <LetterDrawer
          key={editing?.id ?? 'new'}
          direction={direction}
          letter={editing}
          currentFileUrl={editing ? fileUrls[editing.id] : null}
          onClose={closeDrawer}
          onSaved={handleSaved}
        />
      )}
    </main>
  );
}
