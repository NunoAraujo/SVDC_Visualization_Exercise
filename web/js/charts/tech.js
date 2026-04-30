import { clearSvg, svgFrame, chartArea, shortLabel } from "../utils/chart.js";
import { formatCount, formatMoney } from "../utils/format.js";

const d3 = globalThis.d3;

export function drawBreadthBarChart(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 28, right: 110, bottom: 52, left: 74 };
  const { svg, width, height } = svgFrame(selector, 320);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const buckets = data.map((d) => d.breadthBucket);
  const subKeys = ["medianComp", "meanComp"];

  const x0 = d3
    .scaleBand()
    .domain(buckets)
    .range([0, innerWidth])
    .paddingInner(0.28)
    .paddingOuter(0.14);
  const x1 = d3
    .scaleBand()
    .domain(subKeys)
    .range([0, x0.bandwidth()])
    .padding(0.08);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(data, (d) => Math.max(d.medianComp, d.meanComp)) || 1])
    .nice()
    .range([innerHeight, 0]);
  const color = d3.scaleOrdinal().domain(subKeys).range(["#ff6b35", "#15616d"]);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .append("g")
    .attr("class", "gridline")
    .call(d3.axisLeft(y).tickSize(-innerWidth).tickFormat(""));

  const groups = root
    .selectAll("g.bucket")
    .data(data)
    .join("g")
    .attr("class", "bucket")
    .attr("transform", (d) => `translate(${x0(d.breadthBucket)},0)`);

  groups
    .selectAll("rect")
    .data((d) =>
      subKeys.map((key) => ({
        key,
        value: d[key],
        bucket: d.breadthBucket,
        respondents: d.respondents,
      })),
    )
    .join("rect")
    .attr("x", (d) => x1(d.key))
    .attr("y", innerHeight)
    .attr("width", x1.bandwidth())
    .attr("rx", 3)
    .attr("fill", (d) => color(d.key))
    .attr("opacity", 0.88)
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.bucket}</strong> — ${d.key === "medianComp" ? "Median" : "Mean"}: ${formatMoney(d.value)}<br/>Respondents: ${formatCount(d.respondents)}`,
      );
    })
    .on("mouseleave", () => tooltip.hide())
    .transition()
    .duration(600)
    .attr("y", (d) => y(d.value))
    .attr("height", (d) => innerHeight - y(d.value));

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x0));

  root
    .append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat((v) => `$${Math.round(v / 1000)}k`));

  // Legend
  const legend = svg
    .append("g")
    .attr(
      "transform",
      `translate(${margin.left + innerWidth + 14},${margin.top + 10})`,
    );
  [
    { key: "medianComp", label: "Median" },
    { key: "meanComp", label: "Mean" },
  ].forEach(({ key, label }, i) => {
    legend
      .append("rect")
      .attr("y", i * 20)
      .attr("width", 12)
      .attr("height", 12)
      .attr("rx", 2)
      .attr("fill", color(key));
    legend
      .append("text")
      .attr("x", 16)
      .attr("y", i * 20 + 10)
      .attr("class", "legend-text")
      .text(label);
  });
}

export function drawExperienceLollipop(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 18, right: 20, bottom: 58, left: 74 };
  const { svg, width, height } = svgFrame(selector, 320);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const x = d3
    .scalePoint()
    .domain(data.map((d) => d.experienceBucket))
    .range([0, innerWidth])
    .padding(0.5);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(data, (d) => d.medianComp) || 1])
    .nice()
    .range([innerHeight, 0]);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .append("g")
    .attr("class", "gridline")
    .call(d3.axisLeft(y).tickSize(-innerWidth).tickFormat(""));

  root
    .selectAll("line.stem")
    .data(data)
    .join("line")
    .attr("class", "stem")
    .attr("x1", (d) => x(d.experienceBucket))
    .attr("x2", (d) => x(d.experienceBucket))
    .attr("y1", innerHeight)
    .attr("y2", (d) => y(d.medianComp))
    .attr("stroke", "#15616d")
    .attr("stroke-width", 2);

  root
    .selectAll("circle")
    .data(data)
    .join("circle")
    .attr("cx", (d) => x(d.experienceBucket))
    .attr("cy", (d) => y(d.medianComp))
    .attr("r", 7)
    .attr("fill", "#15616d")
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.experienceBucket} years</strong><br/>Median: ${formatMoney(d.medianComp)}`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x));

  root
    .append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat((v) => `$${Math.round(v / 1000)}k`));
}

export function drawLanguageTreemap(selector, data, tooltip) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 360);

  const root = d3
    .hierarchy({ children: data })
    .sum((d) => d.count)
    .sort((a, b) => b.value - a.value);

  d3.treemap().size([width, height]).paddingInner(4)(root);

  const color = d3
    .scaleSequential()
    .domain([0, d3.max(data, (d) => d.count) || 1])
    .interpolator(d3.interpolateSpectral);

  const nodes = svg
    .selectAll("g")
    .data(root.leaves())
    .join("g")
    .attr("transform", (d) => `translate(${d.x0},${d.y0})`);

  nodes
    .append("rect")
    .attr("width", (d) => d.x1 - d.x0)
    .attr("height", (d) => d.y1 - d.y0)
    .attr("rx", 4)
    .attr("fill", (d) => color(d.data.count))
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.data.label}</strong><br/>${formatCount(d.data.count)} developers`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  nodes
    .append("text")
    .attr("x", 8)
    .attr("y", 16)
    .attr("class", "treemap-label")
    .text((d) => shortLabel(d.data.label, Math.max(8, (d.x1 - d.x0) / 8)));
}
