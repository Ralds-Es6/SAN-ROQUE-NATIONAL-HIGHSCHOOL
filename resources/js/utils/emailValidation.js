const COMMON_DOMAIN_TYPOS = {
    'gmal.com': 'gmail.com',
    'gmial.com': 'gmail.com',
    'gnail.com': 'gmail.com',
    'gamil.com': 'gmail.com',
    'gmail.con': 'gmail.com',
    'gmail.co': 'gmail.com',
    'gmail.cm': 'gmail.com',
    'yaho.com': 'yahoo.com',
    'yahoo.con': 'yahoo.com',
    'outlok.com': 'outlook.com',
    'hotmal.com': 'hotmail.com',
};

/**
 * Return a suggested domain correction if a common email domain typo is detected.
 */
export function getEmailTypoSuggestion(email) {
    const cleaned = String(email || '').trim().toLowerCase();
    const atIdx = cleaned.indexOf('@');
    if (atIdx < 1) return null;
    const local = cleaned.slice(0, atIdx);
    const domain = cleaned.slice(atIdx + 1);
    const fixed = COMMON_DOMAIN_TYPOS[domain];
    return fixed ? `${local}@${fixed}` : null;
}

export function emailsMatch(email, confirmEmail) {
    const a = String(email || '').trim().toLowerCase();
    const b = String(confirmEmail || '').trim().toLowerCase();
    return Boolean(a) && a === b;
}

