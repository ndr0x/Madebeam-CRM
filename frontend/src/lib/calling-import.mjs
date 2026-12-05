/** Quoted CSV, semicolon CSV, and TSV; preserves row data exactly before field mapping. */
export function parseDelimited(text, delimiter, rowLimit = Infinity) {
    const clean = text.replace(/^\uFEFF/, '');
    const firstRow = clean.split(/\r?\n/, 1)[0] || '';
    // Detect separators only outside quoted cells (e.g. a company named "Smith, Inc.").
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let quotedHeader = false;
    for (let i = 0; i < firstRow.length; i++) {
        if (firstRow[i] === '"') {
            if (quotedHeader && firstRow[i + 1] === '"')
                i++;
            else
                quotedHeader = !quotedHeader;
        }
        else if (!quotedHeader && firstRow[i] in counts)
            counts[firstRow[i]]++;
    }
    const sep = delimiter || [',', ';', '\t'].reduce((best, candidate) => counts[candidate] > counts[best] ? candidate : best);
    let value = '', row = [], quoted = false, line = 1, rowStart = 1;
    const result = [];
    const finishRow = () => {
        row.push(value.trim());
        if (row.some(Boolean)) {
            if (result.length === rowLimit) throw new Error(`Import up to ${(rowLimit - 1).toLocaleString()} rows per file`);
            Object.defineProperty(row, 'line', { value: rowStart });
            result.push(row);
        }
        row = [];
        value = '';
    };
    for (let i = 0; i < clean.length; i++) {
        const char = clean[i];
        if (char === '"') {
            if (quoted && clean[i + 1] === '"') {
                value += '"';
                i++;
            }
            else
                quoted = !quoted;
        }
        else if (char === sep && !quoted) {
            if (row.length >= 511) throw new Error('Import files support up to 512 columns.');
            row.push(value.trim());
            value = '';
        }
        else if ((char === '\n' || char === '\r') && !quoted) {
            if (char === '\r' && clean[i + 1] === '\n')
                i++;
            finishRow();
            rowStart = ++line;
        }
        else {
            if (char === '\n' || char === '\r' && clean[i + 1] !== '\n') line++;
            value += char;
        }
    }
    if (quoted)
        throw new Error('Unclosed quoted field in file');
    finishRow();
    return result;
}
export const callingIdentity = (s) => s.toLocaleLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '');
export const IMPORT_FIELDS = [
    { key: 'name', label: 'Full name', section: 'Identity', required: false },
    { key: 'first', label: 'First name', section: 'Identity', required: false },
    { key: 'last', label: 'Last name', section: 'Identity', required: false },
    { key: 'company', label: 'Company', section: 'Identity', required: true },
    { key: 'phone', label: 'Phone', section: 'Contact', required: false },
    { key: 'email', label: 'Email', section: 'Contact', required: false },
    { key: 'role', label: 'Job title / Role', section: 'Contact', required: false },
    { key: 'linkedin', label: 'LinkedIn URL', section: 'Contact', required: false },
    { key: 'website', label: 'Company website', section: 'Additional', required: false },
    { key: 'domain', label: 'Company domain', section: 'Additional', required: false },
    { key: 'city', label: 'City / Location', section: 'Additional', required: false },
    { key: 'countryCode', label: 'Country', section: 'Additional', required: false },
    { key: 'timeZone', label: 'Time zone', section: 'Additional', required: false },
    { key: 'tier', label: 'Tier', section: 'Additional', required: false },
];
const aliases = {
    name: ['name', 'fullname', 'contactname', 'person', 'personname', 'prospect', 'leadname', 'contactfullname', 'prospectname'],
    first: ['firstname', 'givenname', 'contactfirstname', 'prospectfirstname'], last: ['lastname', 'surname', 'familyname', 'contactlastname'],
    company: ['company', 'companyname', 'account', 'accountname', 'organization', 'organisation', 'agency', 'business', 'employer', 'employername'],
    role: ['role', 'title', 'jobtitle', 'position', 'designation', 'function', 'jobposition'],
    phone: ['phone', 'phonenumber', 'mobile', 'mobilephone', 'directdial', 'telephone', 'workphone', 'contactphone', 'directphone', 'phone1'],
    email: ['email', 'emailaddress', 'workemail', 'businessemail', 'contactemail', 'email1'],
    website: ['website', 'url', 'companywebsite', 'site', 'companyurl'], domain: ['domain', 'companydomain', 'websitedomain'],
    city: ['city', 'location', 'citystate', 'contactcity', 'cityregion'], tier: ['tier', 'icptier', 'prioritytier', 'leadTier'],
    linkedin: ['linkedin', 'linkedinurl', 'linkedinprofile', 'linkedinprofileurl', 'linkedinlink', 'personlinkedin'],
    countryCode: ['country', 'countrycode', 'countryiso', 'countryiso2', 'countryname', 'regioncountry'],
    timeZone: ['timezone', 'timezonename', 'tz', 'ianaTimezone']
};
const normalizeCountry = (raw) => { const code = raw.trim().toUpperCase(); return { USA: 'US', 'UNITED STATES': 'US', 'UNITED STATES OF AMERICA': 'US', UK: 'GB', 'UNITED KINGDOM': 'GB', ENGLAND: 'GB', CANADA: 'CA' }[code] || code; };
function domainFor(input) {
    const value = input.trim();
    if (!value)
        return '';
    try {
        return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).hostname.replace(/^www\./i, '').toLowerCase();
    }
    catch {
        return '';
    }
}
export function prepareCallingImport(text, limit = 2000) {
    const matrix = parseDelimited(text, undefined, limit + 1);
    if (matrix.length < 2)
        throw new Error('Include a header row and at least one contact');
    if (matrix.length - 1 > limit)
        throw new Error(`Import up to ${limit.toLocaleString()} rows per file`);
    const headings = matrix[0], data = matrix.slice(1);
    if (headings.every(h => !h.trim()))
        throw new Error('The first row must contain column headers');
    return { columns: headings.map((label, index) => ({ index, label: label.trim() || `Column ${index + 1}`, samples: data.map(r => r[index] || '').filter(Boolean).slice(0, 2) })), data, total: data.length };
}
export function suggestCallingImportMapping(source) {
    const mapping = {}, used = new Set();
    for (const field of IMPORT_FIELDS) {
        const index = source.columns.find(c => !used.has(c.index) && aliases[field.key].map(callingIdentity).includes(callingIdentity(c.label)))?.index;
        if (index !== undefined) {
            mapping[field.key] = index;
            used.add(index);
        }
    }
    return mapping;
}
export function validateCallingImportMapping(source, mapping) {
    const errors = [];
    if (mapping.company === undefined)
        errors.push('Map a Company column');
    if (mapping.name === undefined && mapping.first === undefined)
        errors.push('Map Full name or First name');
    const used = new Map();
    for (const field of IMPORT_FIELDS) {
        const i = mapping[field.key];
        if (i === undefined)
            continue;
        if (!Number.isInteger(i) || i < 0 || i >= source.columns.length) {
            errors.push(`Invalid column selected for ${field.label}`);
            continue;
        }
        const previous = used.get(i);
        if (previous)
            errors.push(`${source.columns[i].label} is mapped to both ${previous} and ${field.label}`);
        else
            used.set(i, field.label);
    }
    return errors;
}
export function previewPreparedCallingImport(source, mapping, inferEmailDomain = true) {
    const errors = validateCallingImportMapping(source, mapping);
    if (errors.length)
        throw new Error(errors.join('. '));
    const rows = [], issues = [];
    const value = (r, field) => { const i = mapping[field]; return i === undefined ? '' : (r[i] || '').trim(); };
    for (let i = 0; i < source.data.length; i++) {
        const sourceRow = source.data[i], line = sourceRow.line || i + 2;
        if (sourceRow.length > source.columns.length && sourceRow.slice(source.columns.length).some(Boolean)) {
            issues.push({ line, reason: 'More values than mapped column headers' });
            continue;
        }
        const name = value(sourceRow, 'name') || [value(sourceRow, 'first'), value(sourceRow, 'last')].filter(Boolean).join(' ');
        const company = value(sourceRow, 'company');
        if (!name || !company) {
            issues.push({ line, reason: !name && !company ? 'Name and Company missing' : !name ? 'Name missing' : 'Company missing' });
            continue;
        }
        const rawTier = value(sourceRow, 'tier').replace(/^tier\s*/i, '').toUpperCase();
        if (rawTier && !['A', 'B', 'C'].includes(rawTier)) {
            issues.push({ line, reason: `Unrecognized tier "${value(sourceRow, 'tier')}" (expected A, B or C)` });
            continue;
        }
        const email = value(sourceRow, 'email').toLowerCase();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            issues.push({ line, reason: 'Invalid email address' });
            continue;
        }
        const phone = value(sourceRow, 'phone');
        const digits = phone.replace(/\D/g, '').length;
        if (phone && (digits < 7 || digits > 15)) {
            issues.push({ line, reason: 'Invalid phone number (expected 7–15 digits)' });
            continue;
        }
        const website = value(sourceRow, 'website'), rawDomain = value(sourceRow, 'domain');
        rows.push({ name, company, role: value(sourceRow, 'role'), phone, email, website,
            domain: domainFor(rawDomain) || domainFor(website) || (inferEmailDomain && email.includes('@') ? domainFor(email.split('@')[1]) : ''),
            city: value(sourceRow, 'city'), tier: (rawTier || 'B'), linkedin: value(sourceRow, 'linkedin'),
            countryCode: normalizeCountry(value(sourceRow, 'countryCode')), timeZone: value(sourceRow, 'timeZone'), line });
    }
    return { rows, issues, total: source.total };
}
/** Backward-compatible auto-mapping entry point, optionally accepts explicit header indexes. */
export function previewCallingImport(text, limit = 2000, mapping) {
    const source = prepareCallingImport(text, limit);
    return previewPreparedCallingImport(source, mapping || suggestCallingImportMapping(source));
}
