import {
  FaCompass,
  FaMapMarkerAlt,
  FaTrophy,
  FaUsers,
  FaArrowRight,
  FaGlobeAmericas,
  FaQuestionCircle
} from 'react-icons/fa';
import './ModeSelection.css';
import { SUPPORTED_LANGUAGES, translate } from '../i18n';

const MODES = [
  { id: 'viajero', Icon: FaCompass, color: 'green' },
  { id: 'explorador', Icon: FaMapMarkerAlt, color: 'turquoise' },
  { id: 'experto', Icon: FaTrophy, color: 'gold' },
  { id: 'anfitrion', Icon: FaUsers, color: 'future', disabled: true }
];

function ModeSelection({ language, onLanguageChange, selectedMode, onModeChange, onContinue, onHelp, canContinue = true }) {
  const t = key => translate(language, key);

  return (
    <div className="mode-selection-backdrop">
      <section
        className="mode-selection-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mode-selection-title"
      >
        <header className="mode-selection-header">
          <div className="mode-selection-brand">
            <span className="mode-selection-brand-mark" aria-hidden="true">G</span>
            <div>
              <div className="mode-selection-brand-name">GeoTurismo</div>
              <div className="mode-selection-brand-tagline">{t('home.tagline')}</div>
            </div>
          </div>
          <div className="mode-selection-header-actions">
            <button
              type="button"
              className="mode-selection-help"
              aria-label={t('mobileNav.help')}
              onClick={onHelp}
            >
              <FaQuestionCircle aria-hidden="true" />
              <span>{t('mobileNav.help')}</span>
            </button>
            <label className="mode-language-select">
              <FaGlobeAmericas aria-hidden="true" />
              <select
                aria-label={t('language')}
                value={language}
                onChange={event => onLanguageChange(event.target.value)}
              >
                {SUPPORTED_LANGUAGES.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
              </select>
            </label>
          </div>
        </header>

        <div className="mode-selection-intro">
          <span className="mode-selection-eyebrow">{t('home.pilotRegion')}</span>
          <h1 id="mode-selection-title">{t('home.title')}</h1>
          <p>{t('home.intro')}</p>
        </div>

        <div className="mode-selection-grid">
          {MODES.map(({ id, Icon, color, disabled }) => {
            const { title, subtitle, description, badge } = translate(language, `home.modes.${id}`);
            const selected = selectedMode === id;
            return (
              <button
                key={id}
                type="button"
                className={`mode-option mode-option-${color}${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => onModeChange(id)}
              >
                <span className="mode-option-icon"><Icon aria-hidden="true" /></span>
                <span className="mode-option-copy">
                  <span className="mode-option-heading">
                    <strong>{title}</strong>
                    {badge && <span className="mode-option-badge">{badge}</span>}
                  </span>
                  <span className="mode-option-subtitle">{subtitle}</span>
                  <span className="mode-option-description">{description}</span>
                </span>
                {selected && <span className="mode-option-check" aria-hidden="true">✓</span>}
              </button>
            );
          })}
        </div>

        <footer className="mode-selection-footer">
          <span className="mode-selection-note">{t(canContinue ? 'home.note' : 'home.loading')}</span>
          <button
            type="button"
            className="mode-selection-continue"
            disabled={!selectedMode || !canContinue}
            onClick={onContinue}
          >
            {t('home.continue')} <FaArrowRight aria-hidden="true" />
          </button>
        </footer>
      </section>
    </div>
  );
}

export default ModeSelection;
