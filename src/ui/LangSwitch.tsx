import { setSettings, useSettings, type Lang } from '../app/settings';
import { useT } from '../i18n';

/**
 * Quick language switch in every top bar (as in familygame): "VN | EN", the language in use
 * highlighted; tapping either side switches.
 */
export function LangSwitch() {
  const { lang } = useSettings();
  const t = useT();
  const opt = (l: Lang, label: string) => (
    <button
      type="button"
      aria-pressed={lang === l}
      data-testid={`lang-${l}`}
      lang={l}
      onClick={() => setSettings({ lang: l })}
    >
      {label}
    </button>
  );
  return (
    <div
      className="lang-switch"
      role="group"
      aria-label={t('langSwitch')}
      data-testid="lang-switch"
    >
      {opt('vi', 'VN')}
      {opt('en', 'EN')}
    </div>
  );
}
