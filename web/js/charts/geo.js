import { clearSvg, svgFrame, chartArea, shortLabel } from "../utils/chart.js";
import { formatCount } from "../utils/format.js";

const d3 = globalThis.d3;

// ISO-3166-1 numeric codes for key survey country names
const COUNTRY_ISO = {
  "United States of America": 840,
  Germany: 276,
  India: 356,
  "United Kingdom of Great Britain and Northern Ireland": 826,
  France: 250,
  Canada: 124,
  Ukraine: 804,
  Poland: 616,
  Netherlands: 528,
  Italy: 380,
  Brazil: 76,
};

const ISO_TO_NAME = Object.fromEntries(
  Object.entries(COUNTRY_ISO).map(([name, id]) => [String(id), name]),
);

export function drawChoroplethMap(
  selector,
  countriesData,
  worldAtlas,
  tooltip,
) {
  clearSvg(selector);
  const { svg, width, height } = svgFrame(selector, 255);

  if (!worldAtlas) {
    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height / 2)
      .attr("text-anchor", "middle")
      .attr("class", "axis")
      .text("World map data unavailable (network required)");
    return;
  }

  const topojson = globalThis.topojson;
  const countries = topojson.feature(worldAtlas, worldAtlas.objects.countries);

  const countMap = new Map();
  countriesData.forEach((d) => {
    const iso = COUNTRY_ISO[d.country];
    if (iso) countMap.set(String(iso), d.count);
  });

  const maxCount = d3.max(countriesData, (d) => d.count) || 1;
  const color = d3
    .scaleSequential()
    .domain([0, maxCount])
    .interpolator(d3.interpolateBlues);

  const projection = d3.geoNaturalEarth1().fitExtent(
    [
      [4, 4],
      [width - 4, height - 18],
    ],
    countries,
  );
  const path = d3.geoPath().projection(projection);

  svg
    .append("path")
    .datum(d3.geoGraticule()())
    .attr("fill", "none")
    .attr("stroke", "rgba(130,150,190,0.18)")
    .attr("d", path);

  svg
    .selectAll("path.country-feature")
    .data(countries.features)
    .join("path")
    .attr("class", "country-feature")
    .attr("d", path)
    .attr("fill", (d) => {
      const cnt = countMap.get(String(d.id));
      return cnt ? color(cnt) : "#dde4f0";
    })
    .attr("stroke", "#fff")
    .attr("stroke-width", 0.4)
    .on("mousemove", (event, d) => {
      const name = ISO_TO_NAME[String(d.id)];
      const cnt = countMap.get(String(d.id));
      if (name && cnt) {
        tooltip.show(
          event,
          `<strong>${name}</strong><br/>${formatCount(cnt)} respondents`,
        );
      }
    })
    .on("mouseleave", () => tooltip.hide());

  // Colour legend bar
  const legendW = 120;
  const legendH = 10;
  const legendX = width - legendW - 18;
  const legendY = height - 12;
  const defs = svg.append("defs");
  const grad = defs.append("linearGradient").attr("id", "choro-grad");
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    grad
      .append("stop")
      .attr("offset", `${t * 100}%`)
      .attr("stop-color", color(t * maxCount));
  });
  svg
    .append("rect")
    .attr("x", legendX)
    .attr("y", legendY)
    .attr("width", legendW)
    .attr("height", legendH)
    .attr("rx", 3)
    .attr("fill", "url(#choro-grad)");
  svg
    .append("text")
    .attr("x", legendX)
    .attr("y", legendY - 4)
    .attr("class", "axis")
    .attr("text-anchor", "start")
    .text("0");
  svg
    .append("text")
    .attr("x", legendX + legendW)
    .attr("y", legendY - 4)
    .attr("class", "axis")
    .attr("text-anchor", "end")
    .text(formatCount(maxCount));
}

export function drawAiAdoptionByCountry(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 18, right: 14, bottom: 52, left: 212 };
  const { svg, width, height } = svgFrame(selector, 380);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const byCountry = d3
    .rollups(
      data.filter((d) => d.country !== "No answer"),
      (v) => d3.sum(v, (d) => d.count),
      (d) => d.country,
    )
    .sort((a, b) => d3.descending(a[1], b[1]));

  const countries = byCountry.map((d) => d[0]);
  const usageKeys = [
    "Yes, I use AI tools daily",
    "Yes, I use AI tools weekly",
    "Yes, I use AI tools monthly or infrequently",
    "No, but I plan to soon",
    "No, and I don't plan to",
    "No answer",
  ];

  const pivot = countries.map((country) => {
    const row = { country };
    usageKeys.forEach((k) => {
      const found = data.find((d) => d.country === country && d.aiSelect === k);
      row[k] = found ? found.count : 0;
    });
    return row;
  });

  const stacked = d3.stack().keys(usageKeys)(pivot);
  const maxTotal = d3.max(byCountry, (d) => d[1]) || 1;

  const x = d3
    .scaleLinear()
    .domain([0, maxTotal])
    .nice()
    .range([0, innerWidth]);
  const y = d3
    .scaleBand()
    .domain(countries)
    .range([0, innerHeight])
    .padding(0.22);
  const color = d3
    .scaleOrdinal()
    .domain(usageKeys)
    .range(["#ff6b35", "#f4a259", "#ffd166", "#15616d", "#9f86c0", "#b0bec5"]);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .append("g")
    .attr("class", "gridline")
    .call(d3.axisBottom(x).tickSize(innerHeight).tickFormat(""));

  stacked.forEach((layer) => {
    root
      .selectAll(`rect.layer-${layer.index}`)
      .data(layer)
      .join("rect")
      .attr("class", `layer-${layer.index}`)
      .attr("x", (d) => x(d[0]))
      .attr("y", (d) => y(d.data.country))
      .attr("width", (d) => Math.max(0, x(d[1]) - x(d[0])))
      .attr("height", y.bandwidth())
      .attr("rx", 2)
      .attr("fill", color(layer.key))
      .attr("opacity", 0.9)
      .on("mousemove", (event, d) => {
        tooltip.show(
          event,
          `<strong>${d.data.country}</strong><br/>${layer.key}<br/>${formatCount(d[1] - d[0])}`,
        );
      })
      .on("mouseleave", () => tooltip.hide());
  });

  root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(5));

  root
    .append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat((d) => shortLabel(d, 28)));

  // Legend
  const legend = svg
    .append("g")
    .attr(
      "transform",
      `translate(${margin.left},${margin.top + innerHeight + 32})`,
    );
  usageKeys.forEach((k, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const lx = col * (innerWidth / 3);
    const ly = row * 14;
    legend
      .append("rect")
      .attr("x", lx)
      .attr("y", ly)
      .attr("width", 10)
      .attr("height", 10)
      .attr("rx", 2)
      .attr("fill", color(k));
    legend
      .append("text")
      .attr("x", lx + 14)
      .attr("y", ly + 9)
      .attr("class", "legend-text")
      .text(shortLabel(k, 24));
  });
}

export function drawCountryIndustryMatrix(selector, data, tooltip) {
  clearSvg(selector);
  const margin = { top: 24, right: 14, bottom: 74, left: 156 };
  const { svg, width, height } = svgFrame(selector, 420);
  const { innerWidth, innerHeight } = chartArea(width, height, margin);

  const countries = [...new Set(data.map((d) => d.country))];
  const industries = [...new Set(data.map((d) => d.industry))];

  const x = d3
    .scaleBand()
    .domain(industries)
    .range([0, innerWidth])
    .padding(0.08);
  const y = d3
    .scaleBand()
    .domain(countries)
    .range([0, innerHeight])
    .padding(0.1);

  const maxValue = d3.max(data, (d) => d.count) || 1;
  const color = d3
    .scaleSequential()
    .domain([0, maxValue])
    .interpolator(d3.interpolateYlGnBu);

  const root = svg
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  root
    .selectAll("rect")
    .data(data)
    .join("rect")
    .attr("x", (d) => x(d.industry))
    .attr("y", (d) => y(d.country))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("rx", 4)
    .attr("fill", (d) => color(d.count))
    .on("mousemove", (event, d) => {
      tooltip.show(
        event,
        `<strong>${d.country}</strong><br/>${d.industry}<br/>${formatCount(d.count)} respondents`,
      );
    })
    .on("mouseleave", () => tooltip.hide());

  const xAxis = root
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).tickFormat((d) => shortLabel(d, 20)));

  xAxis
    .selectAll("text")
    .attr("text-anchor", "end")
    .attr("transform", "rotate(-30)")
    .attr("dx", "-0.45em")
    .attr("dy", "0.2em");

  root
    .append("g")
    .attr("class", "axis")
    .call(d3.axisLeft(y).tickFormat((d) => shortLabel(d, 22)));
}
