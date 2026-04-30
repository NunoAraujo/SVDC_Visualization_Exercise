const d3 = globalThis.d3;

function normalizeCompBuckets(data, bucketKey) {
  const rankForBreadth = {
    "0-5": 1,
    "6-10": 2,
    "11-20": 3,
    "21-40": 4,
    "41+": 5,
    "No answer": 99,
  };

  const rankForExperience = {
    "0-2": 1,
    "3-5": 2,
    "6-10": 3,
    "11-20": 4,
    "21+": 5,
    "No answer": 99,
  };

  const rank =
    bucketKey === "breadthBucket" ? rankForBreadth : rankForExperience;

  return [...data].sort(
    (a, b) => (rank[a[bucketKey]] || 50) - (rank[b[bucketKey]] || 50),
  );
}

export function buildViewModel(raw) {
  const aiSelect = raw.ai.summary.ai_select;
  const learningMethods = raw.ai.learning_methods;
  const aiHeatmap = raw.ai.adoption_by_devtype;

  const remoteSat = raw.work.remote_vs_satisfaction.filter(
    (d) => d.jobSat !== "No answer",
  );

  const factorRank = [...raw.work.satisfaction_factor_rankings].sort(
    (a, b) => a.avgRank - b.avgRank,
  );

  const roleSat = raw.work.role_vs_satisfaction.filter(
    (d) => d.jobSat !== "No answer",
  );

  const breadthComp = normalizeCompBuckets(
    raw.tech.compensation_by_breadth,
    "breadthBucket",
  );

  const expComp = normalizeCompBuckets(
    raw.tech.compensation_by_experience,
    "experienceBucket",
  );
  const languages = raw.tech.technology_frequency.languages;

  const countries = raw.country.top_countries;
  const matrix = raw.country.country_industry_matrix;

  const industryTop = d3
    .rollups(
      matrix,
      (vals) => d3.sum(vals, (v) => v.count),
      (d) => d.industry,
    )
    .sort((a, b) => d3.descending(a[1], b[1]))
    .slice(0, 6)
    .map((d) => d[0]);

  const industryTopSet = new Set(industryTop);

  const matrixCompact = matrix.filter((d) => industryTopSet.has(d.industry));

  return {
    ai: {
      select: aiSelect,
      learning: learningMethods,
      heatmap: aiHeatmap,
      trust: raw.ai.summary.ai_trust,
      trustByRole: raw.ai.ai_trust_by_devtype || [],
      learningByRole: raw.ai.learning_by_devtype || [],
      adoptionByCountry: raw.ai.adoption_by_country_top10 || [],
    },
    work: {
      remoteSat,
      factorRank,
      roleSat,
    },
    tech: {
      breadthComp,
      expComp,
      languages,
    },
    country: {
      countries,
      matrix: matrixCompact,
    },
    metadata: raw.metadata,
  };
}
