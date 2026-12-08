import { useId, useState } from 'react';
import { toast } from 'react-toastify';
import { buildLetterRecord, toIsoDate, validateLetterForm } from '../lib/letters';
import { replaceLetterFile, saveLetter } from '../services/letterRepository';

const emptyForm = (direction) => ({
  date: toIsoDate(new Date()),
  letterNumber: '',
  subject: '',
  [direction.companyField]: '',
  responseRequired: '',
  responseLetterNumber: '',
  responseDate: '',
});

const SectionTitle = ({ number, children }) => (
  <legend className="section__title">
    <span className="section__number">{number}</span>
    {children}
  </legend>
);

/**
 * Letter form docked on the right. Creates a letter when `letter` is null.
 * @param {{
 *   direction: import('../config/directions').Direction,
 *   letter: (import('../lib/letters').Letter & { id: string }) | null,
 *   currentFileUrl: string | null | undefined,
 *   onClose: () => void,
 *   onSaved: () => void
 * }} props
 */
export default function LetterDrawer({ direction, letter, currentFileUrl, onClose, onSaved }) {
  const titleId = useId();
  const [form, setForm] = useState(() => ({ ...emptyForm(direction), ...letter }));
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = Boolean(letter?.id);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const problems = validateLetterForm({ ...form, file }, direction);
    setErrors(problems);
    if (problems.length) return;

    setIsSaving(true);
    try {
      const id = await saveLetter(direction, letter?.id ?? null, buildLetterRecord(form, direction));
      if (file) await uploadOrWarn(id, file);
      toast.success(isEditing ? 'Carta atualizada.' : 'Carta registrada.');
      onSaved();
    } catch (error) {
      console.error('Erro ao salvar a carta:', error);
      toast.error('Não foi possível salvar a carta. Tente de novo.');
      setIsSaving(false);
    }
  };

  const uploadOrWarn = async (id, pdf) => {
    try {
      await replaceLetterFile(id, pdf);
    } catch (error) {
      console.error('Erro ao enviar o PDF:', error);
      toast.warning('A carta foi salva, mas o PDF não foi enviado. Anexe de novo pela tabela.');
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && !isSaving) onClose();
  };

  const kicker = `${isEditing ? 'EDITAR REGISTRO' : 'NOVO REGISTRO'} · ${direction.recordKicker}`;
  const fileLabel = file?.name ?? (currentFileUrl ? 'PDF anexado' : 'Nenhum PDF anexado');

  return (
    <>
      <div className="drawer-backdrop" aria-hidden="true" onClick={isSaving ? undefined : onClose} />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <header className="drawer__header">
          <div>
            <div className="drawer__kicker">{kicker}</div>
            <h2 id={titleId} className="drawer__title">
              {isEditing ? letter.letterNumber || 'Carta sem número' : 'Nova carta'}
            </h2>
          </div>
          <button type="button" className="drawer__close" onClick={onClose} disabled={isSaving}>
            Fechar
          </button>
        </header>

        <form id="letter-form" className="drawer__body" onSubmit={handleSubmit} noValidate>
          {errors.length > 0 && (
            <ul className="drawer__errors" role="alert">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}

          <fieldset className="section">
            <SectionTitle number="01">IDENTIFICAÇÃO</SectionTitle>
            <div className="section__grid">
              <label className="field">
                Data
                <input className="field__input field__input--mono" type="date" name="date"
                  value={form.date} onChange={update} required autoFocus />
              </label>
              <label className="field">
                Nº da carta
                <input className="field__input field__input--mono" type="text" name="letterNumber"
                  value={form.letterNumber} onChange={update} />
              </label>
              <label className="field field--wide">
                Assunto
                <textarea className="field__input" name="subject" rows={2}
                  value={form.subject} onChange={update} />
              </label>
              <label className="field field--wide">
                {direction.companyLabel}
                <input className="field__input" type="text" name={direction.companyField}
                  value={form[direction.companyField]} onChange={update} />
              </label>
            </div>
          </fieldset>

          <fieldset className="section">
            <SectionTitle number="02">RESPOSTA</SectionTitle>
            <div className="section__stack">
              <div className="choice" role="radiogroup" aria-label="Cabe resposta?">
                <span className="choice__label">Cabe resposta?</span>
                {[['yes', 'Sim'], ['no', 'Não']].map(([value, label]) => (
                  <label key={value} className="choice__option">
                    <input type="radio" name="responseRequired" value={value}
                      checked={form.responseRequired === value} onChange={update} />
                    {label}
                  </label>
                ))}
              </div>
              <label className="field">
                {direction.responseLabel}
                <input className="field__input field__input--mono" type="text"
                  name="responseLetterNumber" placeholder="em aberto"
                  value={form.responseLetterNumber} onChange={update} />
              </label>
              {direction.hasResponseDate && (
                <label className="field">
                  Data de resposta
                  <input className="field__input field__input--mono" type="date" name="responseDate"
                    value={form.responseDate} onChange={update} />
                </label>
              )}
            </div>
          </fieldset>

          <fieldset className="section">
            <SectionTitle number="03">DOCUMENTO</SectionTitle>
            <div className="file-box">
              <div className="file-box__info">
                <div className="file-box__name">{fileLabel}</div>
                {currentFileUrl && !file && (
                  <a className="file-box__meta" href={currentFileUrl} target="_blank" rel="noopener noreferrer">
                    Abrir PDF atual ↗
                  </a>
                )}
              </div>
              <label className="file-box__pick">
                {currentFileUrl || file ? 'Substituir' : 'Escolher PDF'}
                <input className="visually-hidden" type="file" accept="application/pdf"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              </label>
            </div>
            <p className="hint">Apenas arquivos PDF. Ao substituir, o PDF anterior é apagado.</p>
          </fieldset>
        </form>

        <footer className="drawer__footer">
          <button type="button" className="btn btn--secondary drawer__cancel" onClick={onClose} disabled={isSaving}>
            Cancelar
          </button>
          <button type="submit" form="letter-form" className="btn btn--primary drawer__save" disabled={isSaving}>
            {isSaving ? 'Salvando…' : 'Salvar registro'}
          </button>
        </footer>
      </aside>
    </>
  );
}
