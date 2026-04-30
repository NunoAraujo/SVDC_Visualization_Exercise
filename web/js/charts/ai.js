import {
  clearSvg,
  svgFrame,
  chartArea,
  withTransition,
  shortLabel,
} from "../utils/chart.js";
import { formatCount } from "../utils/format.js";

const d3 = globalThis.d3;

const donutColors = [
  "#ff6b35",
  "#15616d",
  "#f4a259",
  "#5c6b73",
  "#9f86c0",
  "#e76f51",
];

export function drawAiDonut(selector, data, tooltip) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 300);

  const radius = Math.min(width, height) * 0.34;
  const root = svg
    .append("g")
    .attr("transform", `translate(${width / 2},${height / 2})`);

  const pie = d3
    .pie()
    .sort(null)
    .value((d) => d.count);
  const arc = d3
    .arc()
    .innerRadius(radius * 0.55)
    .outerRadius(radius);
  const arcHover = d3
    .arc()
    .innerRadius(radius * 0.52)
    .outerRadius(radius * 1.06);
  const color = d3
    .scaleOrdinal()
    .domain(data.map((d) => d.label))
    .range(donutColors);

  const slices = root
    .selectAll("path")
    .data(pie(data))
    .join("path")
    .attr("fill", (d) => color(d.data.label))
    .attr("d", arc)
    .style("cursor", "pointer")
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.data.label}</strong><br/>${formatCount(d.data.count)} respondents`,
      );
    })
    .on("mouseenter", function () {
      withTransition(d3.select(this), 200).attr("d", arcHover);
    })
    .on("mouseleave", function () {
      tooltip.hide();
      withTransition(d3.select(this), 200).attr("d", arc);
    });

  slices
    .append("title")
    .text((d) => `${d.data.label}: ${formatCount(d.data.count)}`);

  root
    .append("text")
    .attr("text-anchor", "middle")
    .attr("y", -4)
    .attr("class", "chart-center-value")
    .text(formatCount(d3.sum(data, (d) => d.count)));

  root
    .append("text")
    .attr("text-anchor", "middle")
    .attr("y", 16)
    .attr("class", "chart-center-label")
    .text("AI responses");
}

export function drawAiLearningPack(selector, data, tooltip) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 330);

  const packed = d3
    .pack()
    .size([width - 8, height - 8])
    .padding(7)(d3.hierarchy({ children: data }).sum((d) => d.count));

  const palette = d3
    .scaleSequential()
    .domain(d3.extent(data, (d) => d.count))
    .interpolator(d3.interpolateYlOrRd);

  const nodes = svg
    .append("g")
    .attr("transform", "translate(4,4)")
    .selectAll("g")
    .data(packed.leaves())
    .join("g")
    .attr("transform", (d) => `translate(${d.x},${d.y})`);

  nodes
    .append("circle")
    .attr("r", 0)
    .attr("fill", (d) => palette(d.data.count))
    .attr("stroke", "#fff")
    .attr("stroke-width", 1.2)
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.data.label}</strong><br/>${formatCount(d.data.count)} mentions`,
      );
    })
    .on("mouseleave", () => tooltip.hide())
    .transition()
    .duration(700)
    .attr("r", (d) => d.r);

  nodes
    .append("text")
    .attr("text-anchor", "middle")
    .attr("dy", "0.25em")
    .attr("class", "bubble-label")
    .text((d) => shortLabel(d.data.label, Math.max(10, d.r / 3)))
    .style("opacity", (d) => (d.r > 30 ? 1 : 0));
}

export function drawAiRoleHeatmap(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 28, right: 16, bottom: 78, left: 200 };
  const { svg, width, height } = svgFrame(selector, 360);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const roles = [...new Set(data.map((d) => d.devType))];
  const usage = [...new Set(data.map((d) => d.aiSelect))];

  const x = d3.scaleBand().domain(usage).range([0, innerWidth]).padding(0.12);
  const y = d3.scaleBand().domain(roles).range([0, innerHeight]).padding(0.12);
  const color = d3
    .scaleSequential()
    .domain([0, d3.max(data, (d) => d.count) || 1])
    .interpolator(d3.interpolatePuBuGn);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .selectAll("rect")
    .data(data)
    .join("rect")
    .attr("x", (d) => x(d.aiSelect))
    .attr("y", (d) => y(d.devType))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("rx", 6)
    .attr("fill", (d) => color(d.count))
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.devType}</strong><br/>${d.aiSelect}<br/>${formatCount(d.count)} respondents`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  const xAxis = root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x));

  xAxis
    .selectAll("text")
    .attr("text-anchor", "end")
    .attr("transform", "rotate(-25)")
    .attr("dx", "-0.45em")
    .attr("dy", "0.2em")
    .text((d) => shortLabel(d, 26));

  root
    .append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat((d) => shortLabel(d, 26)));
}

export function drawTrustRadar(selector, data, tooltip) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 320);
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;

  const filtered = data.slice(0, 5);
  const max = d3.max(filtered, (d) => d.count) || 1;
  const angle = d3
    .scaleLinear()
    .domain([0, filtered.length])
    .range([0, Math.PI * 2]);
  const r = d3.scaleLinear().domain([0, max]).range([0, radius]);

  const root = svg.append("g").attr("transform", `translate(${cx},${cy})`);

  [0.25, 0.5, 0.75, 1].forEach((tick) => {
    root
      .append("circle")
      .attr("r", radius * tick)
      .attr("fill", "none")
      .attr("stroke", "rgba(46,58,89,0.16)")
      .attr("stroke-dasharray", "3,4");
  });

  const points = filtered.map((d, i) => {
    const theta = angle(i) - Math.PI / 2;
    return [Math.cos(theta) * r(d.count), Math.sin(theta) * r(d.count), d];
  });

  const line = d3
    .line()
    .x((d) => d[0])
    .y((d) => d[1])
    .curve(d3.curveCardinalClosed);

  root
    .append("path")
    .datum(points)
    .attr("d", line)
    .attr("fill", "rgba(21,97,109,0.25)")
    .attr("stroke", "#15616d")
    .attr("stroke-width", 2.4);

  root
    .selectAll("circle.point")
    .data(points)
    .join("circle")
    .attr("class", "point")
    .attr("cx", (d) => d[0])
    .attr("cy", (d) => d[1])
    .attr("r", 5)
    .attr("fill", "#15616d")
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d[2].label}</strong><br/>${formatCount(d[2].count)} respondents`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  filtered.forEach((d, i) => {
    const theta = angle(i) - Math.PI / 2;
    root
      .append("text")
      .attr("x", Math.cos(theta) * (radius + 16))
      .attr("y", Math.sin(theta) * (radius + 16))
      .attr("text-anchor", "middle")
      .attr("class", "radar-label")
      .text(shortLabel(d.label, 16));
  });
}
