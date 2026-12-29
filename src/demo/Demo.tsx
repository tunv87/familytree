/** #/demo: the sample family, open to everyone without signing in (QA 3.1). */
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSettings, setMe } from '../app/settings';
import { exitDemo, openDemo, useCurrentFamily } from '../data/current';
import { useT } from '../i18n';
import { DEMO_ID, DEMO_ME } from './sample';

export function DemoLink() {
  const navigate = useNavigate();
  useEffect(() => {
    openDemo();
    // seen through the eyes of Trần Gia Huy (đời 4), so every card says how to call that person
    if (!getSettings().me?.[DEMO_ID]) setMe(DEMO_ID, DEMO_ME);
    navigate('/', { replace: true });
  }, [navigate]);
  return null;
}

/** "Gia phả mẫu minh họa (không có thật) · Tạo gia phả nhà bạn →" on every screen of the sample. */
export function DemoBanner() {
  const t = useT();
  const navigate = useNavigate();
  const fam = useCurrentFamily();
  if (fam.id !== DEMO_ID) return null;
  return (
    <div className="demo-banner" role="note" data-testid="demo-banner">
      <span>{t('demoBanner')}</span>
      <button
        className="link-btn"
        data-testid="demo-create"
        onClick={() => navigate('/new-family')}
      >
        {t('demoCreate')}
      </button>
      <button
        className="link-btn demo-exit"
        aria-label={t('demoExit')}
        data-testid="demo-exit"
        onClick={() => {
          exitDemo();
          navigate('/');
        }}
      >
        ✕
      </button>
    </div>
  );
}
