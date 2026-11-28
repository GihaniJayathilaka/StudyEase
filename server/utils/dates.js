// Date helpers. Days are calculated in the student's time zone (Sri Lanka by default).
const TZ = process.env.APP_TIMEZONE || 'Asia/Colombo';

// "YYYY-MM-DD" for a date in the app time zone.
function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function daysAgo(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function daysFromNow(n) {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
}

module.exports = { dayKey, daysAgo, daysFromNow, TZ };