import { loadAllData } from "./data/load.js";
import { buildViewModel } from "./data/prepare.js";
import { wireTabs } from "./ui/tabs.js";
import { createTooltip } from "./utils/tooltip.js";
import {
  drawAiDonut,
  drawAiLearningPack,
  drawAiRoleHeatmap,
  drawTrustRadar,
} from "./charts/ai.js";
import {
  drawRemoteSatisfactionHeatmap,
  drawFactorRadial,
  drawRoleRibbon,
} from "./charts/work.js";
import {
  drawBreadthBarChart,
  drawExperienceLollipop,
  drawLanguageTreemap,
} from "./charts/tech.js";
import {
  drawChoroplethMap,
  drawAiAdoptionByCountry,
  drawCountryIndustryMatrix,
} from "./charts/geo.js";

const d3 = globalThis.d3;

const state = {
  activeTab: "section-ai",
  aiRole: "All",
};

let rawData;
let worldData = null;
const tooltip = createTooltip();

function renderMeta(viewModel) {
  const info = document.querySelector("#meta-summary");
  if (!info) {
    return;
  }

  const respondents =
    viewModel.metadata?.rowCount ?? viewModel.metadata?.respondents ?? "-";
  info.textContent = `${Number(respondents).toLocaleString()} respondents in scope`;
}

function renderAll() {
  if (!rawData) {
    return;
  }

  const viewModel = buildViewModel(rawData);
  renderMeta(viewModel);

  // AI role filtering – applied to donut/trust/learning; heatmap always shows all roles
  const aiDonutData =
    state.aiRole === "All"
      ? viewModel.ai.select
      : (() => {
          const filtered = viewModel.ai.heatmap.filter(
            (d) => d.devType === state.aiRole,
          );
          return d3
            .rollups(
              filtered,
              (v) => d3.sum(v, (d) => d.count),
              (d) => d.aiSelect,
            )
            .map(([label, count]) => ({ label, count }));
        })();

  const aiTrustData =
    state.aiRole === "All"
      ? viewModel.ai.trust
      : viewModel.ai.trustByRole
          .filter((d) => d.devType === state.aiRole)
          .map((d) => ({ label: d.trustLevel, count: d.count }));

  const aiLearningData =
    state.aiRole === "All"
      ? viewModel.ai.learning
      : viewModel.ai.learningByRole
          .filter((d) => d.devType === state.aiRole)
          .map((d) => ({ label: d.method, count: d.count }));

  drawAiDonut("#ai-donut", aiDonutData, tooltip);
  drawAiLearningPack("#ai-learning-pack", aiLearningData, tooltip);
  drawAiRoleHeatmap("#ai-role-heatmap", viewModel.ai.heatmap, tooltip);
  drawTrustRadar("#ai-trust-radar", aiTrustData, tooltip);

  drawRemoteSatisfactionHeatmap(
    "#work-remote-heatmap",
    viewModel.work.remoteSat,
    tooltip,
  );
  drawFactorRadial("#work-factor-radial", viewModel.work.factorRank, tooltip);
  drawRoleRibbon("#work-role-ribbon", viewModel.work.roleSat, tooltip);

  drawBreadthBarChart("#tech-breadth-bar", viewModel.tech.breadthComp, tooltip);
  drawExperienceLollipop("#tech-exp-lollipop", viewModel.tech.expComp, tooltip);
  drawLanguageTreemap(
    "#tech-language-treemap",
    viewModel.tech.languages,
    tooltip,
  );

  drawChoroplethMap(
    "#country-choropleth",
    viewModel.country.countries,
    worldData,
    tooltip,
  );
  drawAiAdoptionByCountry(
    "#country-adoption-bar",
    viewModel.ai.adoptionByCountry,
    tooltip,
  );
  drawCountryIndustryMatrix(
    "#country-industry-matrix",
    viewModel.country.matrix,
    tooltip,
  );
}

function setSelectOptions(selectId, options) {
  const select = document.querySelector(`#${selectId}`);
  if (!select) {
    return;
  }

  select.replaceChildren();

  const baseOption = document.createElement("option");
  baseOption.value = "All";
  baseOption.textContent = "All";
  select.append(baseOption);

  options.forEach((item) => {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = item;
    select.append(option);
  });
}

function initializeFilters(raw) {
  const roles = [...new Set(raw.ai.adoption_by_devtype.map((d) => d.devType))];
  setSelectOptions("ai-role-filter", roles);

  const roleSelect = document.querySelector("#ai-role-filter");
  if (roleSelect) {
    roleSelect.value = state.aiRole;
    roleSelect.addEventListener("change", () => {
      state.aiRole = roleSelect.value;
      renderAll();
    });
  }
}

function setupResize() {
  let timer;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(renderAll, 120);
  });
}

wireTabs((activeTab) => {
  state.activeTab = activeTab;
  // Active panel width changes when tab visibility toggles; rerender immediately.
  renderAll();
});

rawData = await loadAllData();
try {
  worldData = await d3.json(
    "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json",
  );
} catch (e) {
  console.warn("Could not load world atlas data", e);
}
initializeFilters(rawData);
renderAll();
requestAnimationFrame(renderAll);
window.addEventListener("load", renderAll, { once: true });
setupResize();
