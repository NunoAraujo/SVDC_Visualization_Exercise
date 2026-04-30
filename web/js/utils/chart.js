const d3 = globalThis.d3;

export function clearSvg(selector) {
  d3.select(selector).selectAll("*").remove();
}

export function svgFrame(selector, minHeight = 320) {
  const svg = d3.select(selector);
  const node = svg.node();
  const width = Math.max(node?.clientWidth || 0, 320);
  const height = Math.max(node?.clientHeight || 0, minHeight);
  svg.attr("viewBox", `0 0 ${width} ${height}`);
  return { svg, width, height };
}

export function chartArea(width, height, margin) {
  return {
    innerWidth: width - margin.left - margin.right,
    innerHeight: height - margin.top - margin.bottom,
  };
}

export function withTransition(selection, duration = 500) {
  return selection.transition().duration(duration).ease(d3.easeCubicOut);
}

export function shortLabel(value, max = 20) {
  if (!value || value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1)}...`;
}
