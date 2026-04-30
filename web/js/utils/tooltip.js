const d3 = globalThis.d3;

export function createTooltip(selector = "#tooltip") {
  const tooltip = d3.select(selector);

  function show(event, html) {
    tooltip
      .html(html)
      .style("left", `${event.clientX + 14}px`)
      .style("top", `${event.clientY + 14}px`)
      .attr("hidden", null);
  }

  function hide() {
    tooltip.attr("hidden", true);
  }

  return { show, hide };
}
