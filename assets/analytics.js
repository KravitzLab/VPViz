// Optional aggregate visitor reporting. No datasets or analysis choices are sent.
(() => {
  'use strict';
  const endpoint = 'https://analytics.lex-kravitz.workers.dev/';
  const choiceKey = 'vpviz-analytics-choice-v1';
  const visitorKey = 'vpviz-analytics-visitor-v1';
  const dialog = document.getElementById('usageDialog');
  const checkbox = document.getElementById('usageConsent');
  const status = document.getElementById('usageStatus');
  let optedOut = false, sent = false, generation = 0;
  const hosted = () => location.origin === 'https://kravitzlab.github.io' && location.pathname.startsWith('/VPViz/');
  const privacy = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  const enabled = () => {
    try { return hosted() && !privacy() && !optedOut && localStorage.getItem(choiceKey) !== 'no'; }
    catch { return false; }
  };
  function report() {
    if (!enabled() || sent) return;
    try {
      let visitor = localStorage.getItem(visitorKey);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitor || '')) {
        visitor = crypto.randomUUID();
        localStorage.setItem(visitorKey, visitor);
      }
      const version = document.getElementById('vpVersion').textContent.match(/\d+\.\d+\.\d+/)?.[0];
      if (!version) return;
      const payload = {app:'VPViz',version,event:'visit',event_id:crypto.randomUUID(),visitor_id:visitor,session_id:crypto.randomUUID(),recordings:0,recording_hours:0,session_type:null};
      const epoch = generation;
      sent = true;
      setTimeout(() => {
        if (epoch !== generation || !enabled()) return;
        try { fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{}); } catch {}
      },0);
    } catch {}
  }
  function refresh() {
    checkbox.checked = enabled();
    checkbox.disabled = privacy() || !hosted();
    status.textContent = privacy() ? 'Off: your browser requests privacy.' : !hosted() ? 'Off: reporting runs only on the hosted site.' : checkbox.checked ? 'On · optional' : 'Off';
  }
  document.getElementById('openUsage').onclick = () => { refresh(); dialog.showModal(); };
  checkbox.onchange = () => {
    if (checkbox.checked && hosted() && !privacy()) {
      try { localStorage.setItem(choiceKey,'yes'); optedOut = false; report(); } catch {}
    } else {
      optedOut = true; generation++; sent = false;
      try { localStorage.setItem(choiceKey,'no'); } catch {}
      try { localStorage.removeItem(visitorKey); } catch {}
    }
    refresh();
  };
  if (privacy()) { try { localStorage.removeItem(visitorKey); } catch {} }
  refresh();
  report();
})();
