/* What the browser itself gives to a screen reader: Chromium's own accessibility tree over its DevTools protocol, and WebKit's own accessibility properties over its inspector. It shows names, roles and live regions. It is not speech: nobody has heard VoiceOver or TalkBack here. */
const flat = t =>
  String(t || '')
    .replace(/[\u2060\u200b]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/* What stands inside of these is a part of their name and nothing of its own. */
const WHOLE = ['button', 'radio', 'checkbox', 'switch', 'img', 'image'];
const TEXT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };

/* In reading order: { role, name, live, on }. Text counts as role “text”. Parts that are hidden or out of reach are not in it. */
export async function tree(p, eng) {
  if (eng === 'chromium') {
    const cdp = await p.context().newCDPSession(p);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    await cdp.detach();
    const by = new Map(nodes.map(n => [n.nodeId, n])),
      out = [],
      walk = n => {
        if (!n) return;
        const of = k => (n.properties || []).find(x => x.name === k)?.value.value;
        if (!n.ignored && n.role?.value !== 'InlineTextBox')
          out.push({
            role: n.role?.value === 'StaticText' ? 'text' : n.role?.value,
            name: flat(n.name?.value),
            live: of('live') || 'off',
            on: of('checked') === 'true' || !!of('selected'),
          });
        if (n.ignored || !WHOLE.includes(n.role?.value)) (n.childIds || []).forEach(id => walk(by.get(id)));
      };
    walk(nodes.find(n => !n.parentId));
    return out;
  }
  const page = p._connection.toImpl(p).delegate._session,
    { root } = await page.send('DOM.getDocument', {}),
    { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: 'body' }),
    out = [];
  const walk = async id => {
    const { properties: x } = await page.send('DOM.getAccessibilityPropertiesForNode', { nodeId: id });
    if (!x.exists || x.hidden) return;
    if (!x.ignored) {
      const text = x.role === 'text' ? (await page.send('DOM.getOuterHTML', { nodeId: id })).outerHTML : '';
      out.push({
        role: x.role || 'generic',
        name: flat(x.label || text.replace(/&(?:amp|lt|gt|nbsp);/g, m => TEXT[m])),
        live: x.liveRegionStatus || 'off',
        on: x.checked === 'true' || !!x.selected,
      });
    }
    if (x.ignored || !WHOLE.includes(x.role)) for (const c of x.childNodeIds || []) await walk(c);
  };
  await walk(nodeId);
  return out;
}

const LIVE =
  '[aria-live]:not([aria-live="off"]), [role="status"]:not([aria-live="off"]), [role="alert"], [role="log"], output:not([aria-live="off"])';
/* Every text that a live region was given while act ran and for a while after it, over all regions of the page that are within reach. What an earlier step still had to say is waited for first. */
export async function heard(p, act, after = 1100) {
  await p.waitForTimeout(1000);
  await p.evaluate(LIVE => {
    const words = e =>
        (e.textContent || '')
          .replace(/[\u2060\u200b]/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      all = () => [...document.querySelectorAll(LIVE)],
      was = new Map(all().map(e => [e, words(e)]));
    window.__heard = [];
    window.__ear?.disconnect();
    window.__ear = new MutationObserver(() => {
      for (const e of all()) {
        const now = words(e);
        if (now === (was.get(e) ?? '')) continue;
        was.set(e, now);
        if (now && !e.closest('[inert], [aria-hidden="true"]')) window.__heard.push(now);
      }
    });
    window.__ear.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-live', 'role'],
    });
  }, LIVE);
  await act();
  await p.waitForTimeout(after);
  return p.evaluate(() => {
    window.__ear.disconnect();
    return window.__heard;
  });
}
