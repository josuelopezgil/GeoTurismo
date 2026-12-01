import { useRef, useState } from 'react';
import { getHelpContent } from '../i18n';

function HelpModal({ show, onClose, language = 'es' }) {
  const [activeTab, setActiveTab] = useState(0);
  const tabRefs = useRef([]);
  const content = getHelpContent(language);
  const sections = content.tabs;
  if (!show) return null;

  const selectTabWithKeyboard = (event, currentIndex) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % sections.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + sections.length) % sections.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = sections.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  const section = sections[activeTab];
  return (
    <div
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
      onKeyDown={(event) => { if (event.key === 'Escape') onClose?.(); }}
      style={{ position: 'fixed', inset: 0, padding: 'max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left))', background: 'rgba(10, 31, 45, .68)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, backdropFilter: 'blur(5px)' }}
    >
      <style>{`
        .gt-help-tablist { display:flex; gap:6px; padding:10px 14px; overflow-x:auto; scrollbar-width:thin; background:#f5faf9; border-bottom:1px solid #dceae6; -webkit-overflow-scrolling:touch; }
        .gt-help-tab { flex:0 0 auto; min-height:44px; padding:9px 13px; border:0; border-radius:12px; background:transparent; color:#315765; font-family:inherit; font-size:13px; font-weight:600; line-height:1.2; cursor:pointer; white-space:nowrap; }
        .gt-help-tab[aria-selected="true"] { color:#fff; background:linear-gradient(115deg,#075d6b,#12a9b5 55%,#32845b); box-shadow:0 5px 14px #075d6b35; }
        .gt-help-tab:focus-visible { outline:3px solid #f5b942; outline-offset:2px; }
        .gt-help-content { padding:clamp(16px,3vw,26px); overflow-y:auto; min-height:0; -webkit-overflow-scrolling:touch; }
        .gt-help-cards { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; margin-top:18px; }
        .gt-help-card { position:relative; padding:15px 16px 15px 20px; border:1px solid #dcebe7; border-radius:15px; background:linear-gradient(145deg,#fff,#f5fbf9); box-shadow:0 5px 16px #164e5a0c; overflow:hidden; }
        .gt-help-card:before { content:""; position:absolute; inset:0 auto 0 0; width:5px; background:linear-gradient(180deg,#08aeb8,#32845b 68%,#f5b942); }
        @media(max-width:600px) { .gt-help-dialog { height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 16px)!important; max-height:none!important; border-radius:18px!important; } .gt-help-tablist { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:5px; padding:8px; overflow:visible; } .gt-help-tab { width:100%; min-height:44px; padding:7px 4px; white-space:normal; font-size:11px; } .gt-help-tab:nth-child(-n+3) { grid-column:span 2; } .gt-help-tab:nth-child(4) { grid-column:2 / span 2; } .gt-help-tab:nth-child(5) { grid-column:4 / span 2; } .gt-help-cards { grid-template-columns:1fr; gap:9px; } .gt-help-card { padding:13px 14px; } }
      `}</style>
      <section className="gt-help-dialog" role="dialog" aria-modal="true" aria-labelledby="gt-help-title" style={{ width: 'min(820px,100%)', height: 'min(740px,calc(100vh - 24px))', maxHeight: 'calc(100vh - 24px)', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#fff', borderRadius: 20, boxShadow: '0 24px 80px rgba(5,35,47,.35)', color: '#24444e', fontSize: 14, lineHeight: 1.6, minWidth: 0 }}>
        <header style={{ background: 'var(--geo-gradient, linear-gradient(115deg,#075d6b,#12a9b5 55%,#32845b))', color: '#fff', padding: '17px clamp(16px,4vw,24px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '.04em', opacity: .85 }}>{content.brand}</div>
            <h2 id="gt-help-title" style={{ margin: '2px 0 0', fontSize: 'clamp(18px,4vw,23px)', lineHeight: 1.25, color: '#fff' }}>{content.title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={content.close} title={content.close} style={{ flex: '0 0 40px', width: 40, height: 40, display: 'grid', placeItems: 'center', border: '1px solid #ffffff80', borderRadius: 12, background: '#ffffff20', color: '#fff', cursor: 'pointer', fontSize: 25, lineHeight: 1 }}>×</button>
        </header>
        <div className="gt-help-tablist" role="tablist" aria-label={content.tabsLabel} onKeyDown={(event) => selectTabWithKeyboard(event, activeTab)}>
          {sections.map((tab, index) => <button className="gt-help-tab" key={tab.id} ref={(element) => { tabRefs.current[index] = element; }} id={`gt-help-tab-${tab.id}`} type="button" role="tab" aria-selected={activeTab === index} aria-controls="gt-help-panel" tabIndex={activeTab === index ? 0 : -1} onClick={() => setActiveTab(index)}>{tab.icon}{' '}{tab.label}</button>)}
        </div>
        <div id="gt-help-panel" className="gt-help-content" role="tabpanel" aria-labelledby={`gt-help-tab-${section.id}`} tabIndex={0}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '17px 18px', borderRadius: 17, background: 'linear-gradient(120deg,#e6f6f0,#e9f7fb 58%,#fff7df)', border: '1px solid #d3eae2' }}>
            <span aria-hidden="true" style={{ fontSize: 32, lineHeight: 1 }}>{section.icon}</span>
            <div><div style={{ color: '#167c72', fontSize: 11, fontWeight: 800, letterSpacing: '.04em' }}>{content.location}</div><p style={{ margin: '5px 0 0', fontSize: 15, lineHeight: 1.55, color: '#174756' }}>{section.intro}</p></div>
          </div>
          <div className="gt-help-cards">
            {section.blocks.map((block) => <article className="gt-help-card" key={block.title}>
              <h3 style={{ margin: '0 0 6px', color: '#075d6b', fontSize: 15, lineHeight: 1.35 }}>{block.title}</h3>
              <p style={{ margin: 0, color: '#45616a' }}>{block.text}</p>
            </article>)}
          </div>
          {section.note && <div style={{ marginTop: 16, padding: '11px 14px', borderLeft: '4px solid #f5b942', borderRadius: '0 11px 11px 0', background: '#fff9e9', color: '#6c5726', fontSize: 12.5 }}>{section.note}</div>}
          <div aria-hidden="true" style={{ display: 'flex', gap: 5, marginTop: 22, justifyContent: 'center' }}>{sections.map((item, index) => <span key={item.id} style={{ width: index === activeTab ? 22 : 7, height: 7, borderRadius: 99, background: index === activeTab ? '#12a9b5' : '#cfdfdc', transition: 'width .2s ease' }} />)}</div>
        </div>
      </section>
    </div>
  );
}

export default HelpModal;
