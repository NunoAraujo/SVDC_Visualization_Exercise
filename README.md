# SVDC Visualization Exercise Dashboard

This project builds a D3.js dashboard with four sections based on the 2025 developer survey dataset.

Sections:

1. AI adoption and developer sentiment/trust

![Alt text](screenshots/Section_1.png)

2. Work arrangement and job satisfaction

![Alt text](screenshots/Section_2.png)

3. Technology stack breadth and compensation

![Alt text](screenshots/Section_3.png)

4. Country/industry context and tooling choices

![Alt text](screenshots/Section_4.png)

## Project Structure

- data/ <-- Inside the data.zip file
  - survey_results_public.csv (raw responses)
  - survey_results_schema.csv (question schema)
- scripts/
  - preprocess.py (offline transformation pipeline)
  - requirements.txt (Python dependencies)
- processed/
  - ai_adoption_sentiment.json
  - work_arrangement_satisfaction.json
  - technology_stack_compensation.json
  - country_industry_tooling.json
  - metadata.json
- web/
  - index.html
  - css/style.css
  - js/app.js
  - js/charts/
  - js/data/
  - js/ui/
  - js/utils/
  - data/ (copy of processed JSON files used by D3 fetch calls)

## Transformation Steps Performed

All processing is done outside the web app in scripts/preprocess.py.

### 1. Load and NA normalization

- Input file: data/survey_results_public.csv
- NA-like tokens are parsed as missing values: NA, N/A, null-like strings, and empty cells.
- Categorical missing values are normalized to No answer.

### 2. Field normalization

- Cleaned shared categorical fields used across sections:
  - Country
  - Industry
  - DevType
  - AISelect
  - RemoteWork
  - JobSat
  - ICorPM
- RemoteWork is grouped into clear buckets:
  - Remote
  - Hybrid
  - In-person
  - Flexible
  - No answer
- JobSat values are normalized to integer-like labels where possible.

### 3. Multi-select parsing

- Semicolon-delimited responses are split into arrays before aggregation.
- Used for fields like:
  - AILearnHow
  - LanguageHaveWorkedWith
  - DatabaseHaveWorkedWith
  - PlatformHaveWorkedWith
  - WebframeHaveWorkedWith
  - DevEnvsHaveWorkedWith

### 4. Compensation preparation and outlier treatment

- Uses ConvertedCompYearly for comparability.
- Compensation is winsorized for trend views at P1 and P99.
- Outliers are not deleted; they are tracked with an outlier counter in summary metadata.

### 5. Section-specific aggregations

#### Section 1 output: ai_adoption_sentiment.json

- AI usage frequency distribution
- AI sentiment distribution
- Trust distribution
- Complex-task handling perception distribution
- AI agent usage distribution
- AI learning method frequency
- AI adoption grouped by dev type and by top countries
- AI adoption grouped by dev type and by top countries
- `ai_trust_by_devtype`: AI trust distribution cross-tabulated by developer role
- `learning_by_devtype`: Top learning methods per developer role

#### Section 2 output: work_arrangement_satisfaction.json

- RemoteWork x JobSat grouped counts
- Ranked importance of satisfaction factors from JobSatPoints\_\*
- Role type (IC vs manager) x JobSat grouped counts

#### Section 3 output: technology_stack_compensation.json

- Stack breadth metric per respondent from combined technology domains
- Compensation summaries by stack breadth bucket
- Compensation summaries by experience bucket
- Top technology frequencies for languages, databases, platforms, web frameworks, dev environments

#### Section 4 output: country_industry_tooling.json

- Top countries and top industries by respondent count
- Country x industry matrix (top categories)
- Top language choices by country
- Top platform choices by industry
- `comp_by_country`: Median and mean compensation per top country (winsorized P1/P99)

### 6. Export for frontend consumption

- JSON files are written to:
  - processed/
  - web/data/
- The D3 app reads only web/data/\*.json.

## Visualization Goals and Communication Plan

### Goal A: Understand current AI adoption and confidence profile

Message to communicate:

- AI usage is not binary; frequency, sentiment, trust, and complexity confidence can diverge.

How this is shown:

- Interactive donut for AI usage profile.
- Bubble-pack for learning method concentration.
- Role x adoption heatmap for distribution by developer profile.
- Trust radar for shape and concentration of trust responses.

### Goal B: Connect work mode with satisfaction patterns

Message to communicate:

- Work arrangement alone does not explain satisfaction; factor priorities and role context matter.

How this is shown:

- RemoteWork x JobSat heatmap for intensity patterns.
- Radial rank chart for satisfaction factors.
- Role-based ribbon chart to compare satisfaction distributions.

### Goal C: Relate technology breadth with compensation outcomes

Message to communicate:

- Broader stacks tend to align with different compensation patterns, but experience is a parallel driver.

How this is shown:

- Bubble scatter for stack breadth vs median compensation with respondent volume encoded by size.
- Grouped bar chart comparing median and mean compensation per stack breadth bucket.
- Lollipop chart for experience-based compensation profile.
- Treemap for language landscape composition.

### Goal D: Expose geo-industry composition and tool preference context

Message to communicate:

- Tooling choices are shaped by country and industry mix, not just individual preference.

How this is shown:

- Country bubble cloud for respondent concentration.
- Choropleth world map for respondent geographic concentration (Natural Earth projection).
- Horizontal stacked bar chart of AI adoption levels by country.
- Country-industry heat matrix for structural concentration patterns.

## Frontend Interaction Notes

- Dashboard-level controls include:
- Per-card filters replace dashboard-level global filters:
  - Section 1 (AI): Each card except the heatmap has an independent role dropdown. All role dropdowns stay in sync.
  - Sections 2 and 3: No interactive filters — charts use the full dataset.
  - Section 4 (Country): No filters — all charts display the full geographic picture.
- Tooltip-driven exploration is enabled across all charts.
- Frontend code was modularized to improve maintainability and readability.

## How to Run

## External Dependencies

- [D3.js v7](https://cdn.jsdelivr.net/npm/d3@7) — loaded from CDN; handles all chart rendering.
- [topojson-client v3](https://cdn.jsdelivr.net/npm/topojson-client@3) — loaded from CDN; decodes world atlas for the choropleth map.
- [world-atlas v2](https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json) — TopoJSON world map fetched asynchronously at startup. A network connection is required for the choropleth to render.

## How to Run

1. Install Python dependencies:

   pip install -r scripts/requirements.txt

2. Generate processed data:

   python scripts/preprocess.py

3. Serve the web folder locally (example):

   cd web
   python -m http.server 8000

4. Open in browser:

   http://localhost:8000
