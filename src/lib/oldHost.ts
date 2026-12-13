import { LOCKED_KEYS } from './kv';

/* od.mahiro.uk and trip.mahiro.uk are closing: their names read as if the
   site were about overdosing or tripping, which it isn't. A visitor with
   nothing kept there is sent on to journal.kborrt.shop. One with a journal
   there stays, with a line saying to export it and import it at the new
   address, since what's kept on a device belongs to the address it was
   kept under and can't be carried across by the site. */

export const NEW_HOME = 'https://journal.kborrt.shop';

/** Whether this is one of the addresses that are closing. */
export const onOldHost = () => /^(od|trip)\./.test(window.location.hostname);

/** Anything of the person's kept under this address. */
function keepsAnything(): boolean {
    try {
        for (let k = 0; k < localStorage.length; k++) {
            const key = localStorage.key(k) ?? '';
            if (LOCKED_KEYS.includes(key) || key.startsWith('journal.lock') || key.startsWith('journal.box')) return true;
        }
    } catch {
        /* no storage to read: nothing to lose */
    }
    return false;
}

/** On a closing address with nothing kept: go to the new one. */
export function leaveOldHost(): boolean {
    if (!onOldHost() || keepsAnything()) return false;
    const { pathname, search, hash } = window.location;
    window.location.replace(NEW_HOME + pathname + search + hash);
    return true;
}
