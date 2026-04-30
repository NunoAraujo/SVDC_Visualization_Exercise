export function formatCount(value) {
  return Number(value || 0).toLocaleString();
}

export function formatMoney(value) {
  return `$${Math.round(Number(value || 0)).toLocaleString()}`;
}

export function filterNoAnswer(data, key, includeNoAnswer) {
  if (includeNoAnswer) {
    return data;
  }
  return data.filter((d) => String(d[key] || "").toLowerCase() !== "no answer");
}

export function topN(data, key, count = 10) {
  return [...data]
    .sort((a, b) => Number(b[key] || 0) - Number(a[key] || 0))
    .slice(0, count);
}
