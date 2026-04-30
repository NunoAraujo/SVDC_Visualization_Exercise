const d3 = globalThis.d3;

export async function loadAllData() {
  const [ai, work, tech, country, metadata] = await Promise.all([
    d3.json("data/ai_adoption_sentiment.json"),
    d3.json("data/work_arrangement_satisfaction.json"),
    d3.json("data/technology_stack_compensation.json"),
    d3.json("data/country_industry_tooling.json"),
    d3.json("data/metadata.json"),
  ]);

  return { ai, work, tech, country, metadata };
}
