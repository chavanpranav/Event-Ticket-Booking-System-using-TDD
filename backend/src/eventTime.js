// The admin datetime-local input records starts to the minute.
function startOfMinute(now = Date.now()) {
  const date = new Date(now);
  date.setSeconds(0, 0);
  return date;
}

module.exports = { startOfMinute };
