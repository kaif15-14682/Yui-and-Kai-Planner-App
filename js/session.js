// What the planner keeps in the browser, and for how long. The sign-in and the copy of the planner sit in the
// tab's own storage, which the browser clears when the tab closes, so closing it signs you out and a reload doesn't.
// Saves that haven't reached the server stay on the device, one list per person, so closing a tab can't lose one.
const TOKEN = 'll-token', USER = 'll-user', COPY = 'll-cache', OLD_QUEUE = 'll-queue';
const queueKey = user => OLD_QUEUE + '-' + user;

// A browser can refuse storage. The sign-in then lasts as long as the page, and nothing else changes.
function shelf(open) {
  const use = fn => { try { return fn(open()); } catch (e) { return null; } };
  return {
    get: k => use(s => s.getItem(k)),
    set: (k, v) => use(s => s.setItem(k, v)),
    drop: k => use(s => s.removeItem(k))
  };
}
const parse = text => { try { return JSON.parse(text || 'null'); } catch (e) { return null; } };

export function makeSession(openTab, openDevice) {
  const tab = shelf(openTab), device = shelf(openDevice);
  const readQueue = user => {
    const items = parse(device.get(queueKey(user)));
    return Array.isArray(items) ? items : [];
  };
  const saveQueue = (user, items) => {
    if (items.length) device.set(queueKey(user), JSON.stringify(items));
    else device.drop(queueKey(user));
  };

  // Older versions kept all of this on the device, where it outlived the tab. Their waiting saves still count.
  const old = parse(device.get(OLD_QUEUE));
  if (old?.user && old.items?.length) saveQueue(old.user, [...readQueue(old.user), ...old.items]);
  for (const k of [TOKEN, USER, COPY, OLD_QUEUE]) device.drop(k);

  return {
    saved: () => ({ token: tab.get(TOKEN) || '', user: tab.get(USER) || '' }),
    begin(token, user) { tab.set(TOKEN, token); tab.set(USER, user); },
    end() { for (const k of [TOKEN, USER, COPY]) tab.drop(k); },
    readCache(user) { const c = parse(tab.get(COPY)); return c && c.user === user ? c : null; },
    saveCache(copy) { tab.set(COPY, JSON.stringify(copy)); },
    readQueue,
    saveQueue,
    dropQueue(user) { device.drop(queueKey(user)); }
  };
}
