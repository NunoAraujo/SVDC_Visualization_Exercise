import { clearSvg, svgFrame, chartArea, shortLabel } from "../utils/chart.js";
import { formatCount } from "../utils/format.js";

const d3 = globalThis.d3;

export function drawRemoteSatisfactionHeatmap(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 24, right: 18, bottom: 58, left: 94 };
  const { svg, width, height } = svgFrame(selector, 340);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const remote = [...new Set(data.map((d) => d.remoteWork))];
  const sat = [...new Set(data.map((d) => d.jobSat))].sort(
    (a, b) => Number(a) - Number(b),
  );

  const x = d3.scaleBand().domain(sat).range([0, innerWidth]).padding(0.1);
  const y = d3.scaleBand().domain(remote).range([0, innerHeight]).padding(0.1);
  const color = d3
    .scaleSequential()
    .domain([0, d3.max(data, (d) => d.count) || 1])
    .interpolator(d3.interpolateTurbo);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .selectAll("rect")
    .data(data)
    .join("rect")
    .attr("x", (d) => x(d.jobSat))
    .attr("y", (d) => y(d.remoteWork))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("rx", 4)
    .attr("fill", (d) => color(d.count))
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.remoteWork}</strong><br/>Satisfaction ${d.jobSat}: ${formatCount(d.count)}`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x));
  root.append("g").attr("class", "axis").call(d3.axisLeft(y));
}

export function drawFactorRadial(selector, data, tooltip) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 360);
  const root = svg
    .append("g")
    .attr("transform", `translate(${width / 2},${height / 2})`);
  const radius = Math.min(width, height) * 0.38;

  const ranked = [...data].sort((a, b) => a.avgRank - b.avgRank);
  const minRank = d3.min(ranked, (d) => d.avgRank) || 1;
  const maxRank = d3.max(ranked, (d) => d.avgRank) || 10;

  const angle = d3
    .scaleBand()
    .domain(ranked.map((d) => d.factor))
    .range([0, Math.PI * 2])
    .align(0);
  const scale = d3.scaleLinear().domain([maxRank, minRank]).range([20, radius]);
  const color = d3
    .scaleSequential()
    .domain([maxRank, minRank])
    .interpolator(d3.interpolateViridis);

  root
    .selectAll("path")
    .data(ranked)
    .join("path")
    .attr(
      "d",
      d3
        .arc()
        .innerRadius(10)
        .outerRadius((d) => scale(d.avgRank))
        .startAngle((d) => angle(d.factor))
        .endAngle((d) => angle(d.factor) + angle.bandwidth())
        .padAngle(0.03)
        .padRadius(12),
    )
    .attr("fill", (d) => color(d.avgRank))
    .attr("opacity", 0.9)
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.factor}</strong><br/>Average rank: ${d.avgRank.toFixed(2)}`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  ranked.forEach((d) => {
    const a = angle(d.factor) + angle.bandwidth() / 2 - Math.PI / 2;
    const labelRadius = scale(d.avgRank) + 18;
    root
      .append("text")
      .attr("x", Math.cos(a) * labelRadius)
      .attr("y", Math.sin(a) * labelRadius)
      .attr("text-anchor", "middle")
      .attr("class", "radar-label")
      .text(shortLabel(d.factor, 16));
  });
}

export function drawRoleRibbon(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 18, right: 20, bottom: 52, left: 72 };
  const { svg, width, height } = svgFrame(selector, 320);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const grouped = d3.rollups(
    data,
    (vals) => vals.map((v) => ({ jobSat: Number(v.jobSat), count: v.count })),
    (d) => d.roleType,
  );

  const satDomain = [...new Set(data.map((d) => Number(d.jobSat)))].sort(
    (a, b) => a - b,
  );
  const flat = grouped.flatMap(([, values]) => values);

  const x = d3
    .scaleLinear()
    .domain(d3.extent(satDomain))
    .range([0, innerWidth]);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(flat, (d) => d.count) || 1])
    .nice()
    .range([innerHeight, 0]);
  const color = d3
    .scaleOrdinal()
    .domain(grouped.map((d) => d[0]))
    .range(["#ff6b35", "#15616d", "#5c6b73"]);

  const line = d3
    .line()
    .curve(d3.curveMonotoneX)
    .x((d) => x(d.jobSat))
    .y((d) => y(d.count));

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .append("g")
    .attr("class", "gridline")
    .call(d3.axisLeft(y).tickSize(-innerWidth).tickFormat(""));

  grouped.forEach(([role, values]) => {
    const sorted = [...values].sort((a, b) => a.jobSat - b.jobSat);

    root
      .append("path")
      .datum(sorted)
      .attr("fill", "none")
      .attr("stroke", color(role))
      .attr("stroke-width", 2.4)
      .attr("d", line);

    root
      .selectAll(`circle-${role.replaceAll(" ", "-")}`)
      .data(sorted)
      .join("circle")
      .attr("cx", (d) => x(d.jobSat))
      .attr("cy", (d) => y(d.count))
      .attr("r", 3.5)
      .attr("fill", color(role))
      .on("mousemove", (event, d) => {
        tooltip.show(
          event,
          `<strong>${role}</strong><br/>Satisfaction ${d.jobSat}: ${formatCount(d.count)}`,
        );
      })
      .on("mouseleave", () => tooltip.hide());
  });

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(11));
  root.append("g").attr("class", "axis").call(d3.axisLeft(y));

  const legend = root
    .append("g")
    .attr("transform", `translate(${innerWidth - 180},8)`);
  grouped.forEach(([role], i) => {
    legend
      .append("circle")
      .attr("cx", 0)
      .attr("cy", i * 18)
      .attr("r", 5)
      .attr("fill", color(role));
    legend
      .append("text")
      .attr("x", 12)
      .attr("y", i * 18 + 4)
      .attr("class", "legend-text")
      .text(shortLabel(role, 24));
  });
}
