// Kept apart from report-pdf.js so screens can show these without loading the PDF library.
// The review period as people read it: "1 Nov – 30 Nov 2026" (owner request, 6 December 2026).
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export function reviewPeriodText(from, to) {
    const a = new Date(from + 'T00:00:00Z'), b = new Date(to + 'T00:00:00Z');
    if (from === to) return dayMonthYear.format(a);
    return (a.getUTCFullYear() === b.getUTCFullYear() ? dayMonth.format(a) : dayMonthYear.format(a)) + ' – ' + dayMonthYear.format(b);
}
// Download names that say whose report it is and for which dates, ready to send to a school owner:
// "School 360 report - Sunrise Public School - 1 Nov to 30 Nov 2026.pdf". Letters, numbers and simple punctuation only.
export function reportPdfName({ schools = [], teacher = '', from, to }) {
    const who = teacher ? ['Teacher 360 report', teacher, schools[0]] : ['School 360 report', schools.length === 1 ? schools[0] : schools.length + ' schools'];
    return [...who, reviewPeriodText(from, to).replace(' – ', ' to ')].filter(Boolean).join(' - ').replace(/[^\p{L}\p{N} .,()&'-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 180) + '.pdf';
}
