from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Iterable, List

import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
RAW_DATA_PATH = ROOT / "data" / "survey_results_public.csv"
PROCESSED_DIR = ROOT / "processed"
WEB_DATA_DIR = ROOT / "web" / "data"


NA_VALUES = ["NA", "N/A", "na", "None", "none", "null", "NULL", ""]
NO_ANSWER = "No answer"


def split_multi(value: object) -> List[str]:
    if pd.isna(value):
        return []
    parts = [p.strip() for p in str(value).split(";")]
    return [p for p in parts if p]


def safe_numeric(series: pd.Series) -> pd.Series:
    return pd.to_numeric(series, errors="coerce")


def normalize_remote(value: object) -> str:
    if pd.isna(value):
        return NO_ANSWER
    raw = str(value)
    if "Remote" in raw:
        return "Remote"
    if "Hybrid" in raw:
        return "Hybrid"
    if "In-person" in raw:
        return "In-person"
    if "Your choice" in raw:
        return "Flexible"
    return raw


def normalize_text(value: object, fallback: str = NO_ANSWER) -> str:
    if pd.isna(value):
        return fallback
    text = str(value).strip()
    return text if text else fallback


def normalize_jobsat(value: object) -> str:
    if pd.isna(value):
        return NO_ANSWER
    try:
        num = float(value)
        if num.is_integer():
            return str(int(num))
    except (TypeError, ValueError):
        pass
    text = str(value).strip()
    return text if text else NO_ANSWER


def series_counts(df: pd.DataFrame, col: str, top_n: int | None = None) -> List[Dict[str, object]]:
    normalized = df[col].apply(lambda x: NO_ANSWER if pd.isna(x) else str(x).strip() or NO_ANSWER)
    counts = normalized.value_counts(dropna=False)
    if top_n is not None:
        counts = counts.head(top_n)
    return [{"label": str(idx), "count": int(val)} for idx, val in counts.items()]


def list_count(values: Iterable[object], top_n: int = 20) -> List[Dict[str, object]]:
    acc: Dict[str, int] = {}
    for item in values:
        for token in split_multi(item):
            acc[token] = acc.get(token, 0) + 1
    ranked = sorted(acc.items(), key=lambda x: x[1], reverse=True)[:top_n]
    return [{"label": k, "count": int(v)} for k, v in ranked]


def build_ai_section(df: pd.DataFrame) -> Dict[str, object]:
    section = {
        "summary": {
            "ai_select": series_counts(df, "AISelect"),
            "ai_sentiment": series_counts(df, "AISent"),
            "ai_trust": series_counts(df, "AIAcc"),
            "ai_complexity": series_counts(df, "AIComplex"),
            "ai_agents": series_counts(df, "AIAgents"),
        },
        "learning_methods": list_count(df.get("AILearnHow", pd.Series(dtype=str)), top_n=15),
    }

    grouped = (
        df.groupby(["DevTypeClean", "AISelectClean"], dropna=False)
        .size()
        .reset_index(name="count")
    )
    section["adoption_by_devtype"] = [
        {
            "devType": row["DevTypeClean"],
            "aiSelect": row["AISelectClean"],
            "count": int(row["count"]),
        }
        for _, row in grouped.iterrows()
    ]

    country_top = df["CountryClean"].value_counts().head(10).index
    country_ai = (
        df[df["CountryClean"].isin(country_top)]
        .groupby(["CountryClean", "AISelectClean"]) 
        .size()
        .reset_index(name="count")
    )
    section["adoption_by_country_top10"] = [
        {
            "country": row["CountryClean"],
            "aiSelect": row["AISelectClean"],
            "count": int(row["count"]),
        }
        for _, row in country_ai.iterrows()
    ]

    # Trust (AIAcc) breakdown by developer type
    trust_by_dt = (
        df.groupby(["DevTypeClean", "AIAcc"], dropna=False)
        .size()
        .reset_index(name="count")
    )
    trust_by_dt["AIAcc"] = trust_by_dt["AIAcc"].apply(normalize_text)
    section["ai_trust_by_devtype"] = [
        {
            "devType": str(row["DevTypeClean"]),
            "trustLevel": row["AIAcc"],
            "count": int(row["count"]),
        }
        for _, row in trust_by_dt.iterrows()
    ]

    # Learning methods breakdown by developer type
    learning_rows: List[Dict[str, object]] = []
    for dev_type, sub in df.groupby("DevTypeClean"):
        methods = list_count(sub.get("AILearnHow", pd.Series(dtype=str)), top_n=10)
        for item in methods:
            learning_rows.append(
                {"devType": str(dev_type), "method": item["label"], "count": item["count"]}
            )
    section["learning_by_devtype"] = learning_rows

    return section


def build_work_section(df: pd.DataFrame) -> Dict[str, object]:
    remote_sat = (
        df.groupby(["RemoteWorkClean", "JobSatClean"], dropna=False)
        .size()
        .reset_index(name="count")
    )

    job_sat_cols = [
        "JobSatPoints_1",
        "JobSatPoints_2",
        "JobSatPoints_3",
        "JobSatPoints_4",
        "JobSatPoints_5",
        "JobSatPoints_6",
        "JobSatPoints_7",
        "JobSatPoints_8",
        "JobSatPoints_9",
        "JobSatPoints_10",
        "JobSatPoints_11",
        "JobSatPoints_13",
        "JobSatPoints_14",
        "JobSatPoints_16",
    ]

    label_map = {
        "JobSatPoints_1": "Control over quality",
        "JobSatPoints_2": "Autonomy and trust",
        "JobSatPoints_3": "Team collaboration",
        "JobSatPoints_4": "Expert mentors",
        "JobSatPoints_5": "Mentor others",
        "JobSatPoints_6": "Develop expertise",
        "JobSatPoints_7": "Solve real problems",
        "JobSatPoints_8": "Stability and growth",
        "JobSatPoints_9": "Innovation and complexity",
        "JobSatPoints_10": "Work with new tech",
        "JobSatPoints_11": "Pay and benefits",
        "JobSatPoints_13": "Peer recognition",
        "JobSatPoints_14": "Leadership recognition",
        "JobSatPoints_16": "Like your manager",
    }

    ranking_summary = []
    for col in job_sat_cols:
        if col not in df.columns:
            continue
        numeric = safe_numeric(df[col])
        ranking_summary.append(
            {
                "factor": label_map[col],
                "avgRank": float(np.nanmean(numeric)) if numeric.notna().any() else None,
                "responses": int(numeric.notna().sum()),
            }
        )

    ranking_summary = [item for item in ranking_summary if item["avgRank"] is not None]
    ranking_summary.sort(key=lambda x: x["avgRank"])

    role_sat = (
        df.groupby(["ICorPMClean", "JobSatClean"], dropna=False)
        .size()
        .reset_index(name="count")
    )

    return {
        "remote_vs_satisfaction": [
            {
                "remoteWork": row["RemoteWorkClean"],
                "jobSat": row["JobSatClean"],
                "count": int(row["count"]),
            }
            for _, row in remote_sat.iterrows()
        ],
        "satisfaction_factor_rankings": ranking_summary,
        "role_vs_satisfaction": [
            {
                "roleType": row["ICorPMClean"],
                "jobSat": row["JobSatClean"],
                "count": int(row["count"]),
            }
            for _, row in role_sat.iterrows()
        ],
    }


def build_tech_section(df: pd.DataFrame) -> Dict[str, object]:
    def stack_breadth(row: pd.Series) -> int:
        cols = [
            "LanguageHaveWorkedWith",
            "DatabaseHaveWorkedWith",
            "PlatformHaveWorkedWith",
            "WebframeHaveWorkedWith",
            "DevEnvsHaveWorkedWith",
        ]
        unique: set[str] = set()
        for col in cols:
            for item in split_multi(row.get(col)):
                unique.add(item)
        return len(unique)

    temp = df.copy()
    temp["StackBreadth"] = temp.apply(stack_breadth, axis=1)
    temp["ToolCountWorkNum"] = safe_numeric(temp.get("ToolCountWork", pd.Series(dtype=float)))
    temp["WorkExpNum"] = safe_numeric(temp.get("WorkExp", pd.Series(dtype=float)))

    comp = safe_numeric(temp.get("ConvertedCompYearly", pd.Series(dtype=float)))
    p01 = comp.quantile(0.01)
    p99 = comp.quantile(0.99)
    temp["CompensationYearly"] = comp
    temp["CompensationCapped"] = comp.clip(lower=p01, upper=p99)
    temp["CompOutlier"] = (comp < p01) | (comp > p99)

    breadth_bins = pd.cut(
        temp["StackBreadth"],
        bins=[-1, 5, 10, 20, 40, 500],
        labels=["0-5", "6-10", "11-20", "21-40", "41+"],
    )
    temp["BreadthBucket"] = breadth_bins.astype("string").fillna(NO_ANSWER)

    comp_by_breadth = (
        temp[temp["CompensationCapped"].notna()]
        .groupby("BreadthBucket")
        .agg(
            respondents=("ResponseId", "count"),
            medianComp=("CompensationCapped", "median"),
            meanComp=("CompensationCapped", "mean"),
        )
        .reset_index()
    )

    exp_bins = pd.cut(
        temp["WorkExpNum"],
        bins=[-1, 2, 5, 10, 20, 80],
        labels=["0-2", "3-5", "6-10", "11-20", "21+"],
    )
    temp["ExperienceBucket"] = exp_bins.astype("string").fillna(NO_ANSWER)

    comp_by_exp = (
        temp[temp["CompensationCapped"].notna()]
        .groupby("ExperienceBucket")
        .agg(
            respondents=("ResponseId", "count"),
            medianComp=("CompensationCapped", "median"),
            meanComp=("CompensationCapped", "mean"),
        )
        .reset_index()
    )

    tech_freq = {
        "languages": list_count(temp.get("LanguageHaveWorkedWith", pd.Series(dtype=str)), top_n=15),
        "databases": list_count(temp.get("DatabaseHaveWorkedWith", pd.Series(dtype=str)), top_n=15),
        "platforms": list_count(temp.get("PlatformHaveWorkedWith", pd.Series(dtype=str)), top_n=15),
        "webframes": list_count(temp.get("WebframeHaveWorkedWith", pd.Series(dtype=str)), top_n=15),
        "devEnvs": list_count(temp.get("DevEnvsHaveWorkedWith", pd.Series(dtype=str)), top_n=15),
    }

    return {
        "summary": {
            "respondents": int(len(temp)),
            "validCompensation": int(temp["CompensationYearly"].notna().sum()),
            "outlierCount": int(temp["CompOutlier"].sum()),
            "compPercentile01": float(p01) if pd.notna(p01) else None,
            "compPercentile99": float(p99) if pd.notna(p99) else None,
        },
        "compensation_by_breadth": [
            {
                "breadthBucket": row["BreadthBucket"],
                "respondents": int(row["respondents"]),
                "medianComp": float(row["medianComp"]),
                "meanComp": float(row["meanComp"]),
            }
            for _, row in comp_by_breadth.iterrows()
        ],
        "compensation_by_experience": [
            {
                "experienceBucket": row["ExperienceBucket"],
                "respondents": int(row["respondents"]),
                "medianComp": float(row["medianComp"]),
                "meanComp": float(row["meanComp"]),
            }
            for _, row in comp_by_exp.iterrows()
        ],
        "technology_frequency": tech_freq,
    }


def build_country_section(df: pd.DataFrame) -> Dict[str, object]:
    top_countries = df["CountryClean"].value_counts().head(12)
    top_industries = df["IndustryClean"].value_counts().head(12)

    c_i = (
        df[df["CountryClean"].isin(top_countries.index) & df["IndustryClean"].isin(top_industries.index)]
        .groupby(["CountryClean", "IndustryClean"]) 
        .size()
        .reset_index(name="count")
    )

    def grouped_tools(group_col: str, field: str, top_n: int = 8) -> List[Dict[str, object]]:
        rows: List[Dict[str, object]] = []
        for key, sub in df.groupby(group_col):
            counter = list_count(sub.get(field, pd.Series(dtype=str)), top_n=top_n)
            for item in counter:
                rows.append({group_col: key, "tool": item["label"], "count": item["count"]})
        return rows

    return {
        "top_countries": [{"country": k, "count": int(v)} for k, v in top_countries.items()],
        "top_industries": [{"industry": k, "count": int(v)} for k, v in top_industries.items()],
        "country_industry_matrix": [
            {
                "country": row["CountryClean"],
                "industry": row["IndustryClean"],
                "count": int(row["count"]),
            }
            for _, row in c_i.iterrows()
        ],
        "top_languages_by_country": grouped_tools("CountryClean", "LanguageHaveWorkedWith"),
        "top_platforms_by_industry": grouped_tools("IndustryClean", "PlatformHaveWorkedWith"),
    }
    # Median compensation by country (winsorised P1/P99 over full dataset)
    comp = pd.to_numeric(df.get("ConvertedCompYearly", pd.Series(dtype=float)), errors="coerce")
    p01 = comp.quantile(0.01)
    p99 = comp.quantile(0.99)
    comp_capped = comp.clip(lower=p01, upper=p99)
    df_c = df.assign(_CompCapped=comp_capped)
    comp_by_country = (
        df_c[df_c["CountryClean"].isin(top_countries.index) & df_c["_CompCapped"].notna()]
        .groupby("CountryClean")
        .agg(
            medianComp=("_CompCapped", "median"),
            meanComp=("_CompCapped", "mean"),
            respondents=("ResponseId", "count"),
        )
        .reset_index()
    )

    return {
        "top_countries": [{"country": k, "count": int(v)} for k, v in top_countries.items()],
        "top_industries": [{"industry": k, "count": int(v)} for k, v in top_industries.items()],
        "country_industry_matrix": [
            {
                "country": row["CountryClean"],
                "industry": row["IndustryClean"],
                "count": int(row["count"]),
            }
            for _, row in c_i.iterrows()
        ],
        "comp_by_country": [
            {
                "country": row["CountryClean"],
                "medianComp": float(row["medianComp"]),
                "meanComp": float(row["meanComp"]),
                "respondents": int(row["respondents"]),
            }
            for _, row in comp_by_country.iterrows()
        ],
        "top_languages_by_country": grouped_tools("CountryClean", "LanguageHaveWorkedWith"),
        "top_platforms_by_industry": grouped_tools("IndustryClean", "PlatformHaveWorkedWith"),
    }


def build_metadata(df: pd.DataFrame) -> Dict[str, object]:
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "rowCount": int(len(df)),
        "columns": list(df.columns),
        "notes": {
            "naPolicy": "NA-like tokens are parsed as missing values.",
            "multiSelectPolicy": "Semicolon-delimited multi-select columns are split into arrays during aggregation.",
            "compensationPolicy": "ConvertedCompYearly is winsorized at P1/P99 for trend charts while tracking outlier counts.",
        },
    }


def ensure_dirs() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    WEB_DATA_DIR.mkdir(parents=True, exist_ok=True)


def write_json(filename: str, payload: Dict[str, object]) -> None:
    processed_path = PROCESSED_DIR / filename
    web_path = WEB_DATA_DIR / filename
    content = json.dumps(payload, indent=2, ensure_ascii=True)
    processed_path.write_text(content, encoding="utf-8")
    web_path.write_text(content, encoding="utf-8")


def main() -> None:
    ensure_dirs()

    df = pd.read_csv(
        RAW_DATA_PATH,
        na_values=NA_VALUES,
        keep_default_na=True,
        low_memory=False,
    )

    df["ResponseId"] = safe_numeric(df.get("ResponseId", pd.Series(dtype=float))).astype("Int64")

    df["CountryClean"] = df.get("Country", pd.Series(dtype=str)).apply(normalize_text)
    df["IndustryClean"] = df.get("Industry", pd.Series(dtype=str)).apply(normalize_text)
    df["DevTypeClean"] = df.get("DevType", pd.Series(dtype=str)).apply(normalize_text)
    df["AISelectClean"] = df.get("AISelect", pd.Series(dtype=str)).apply(normalize_text)
    df["RemoteWorkClean"] = df.get("RemoteWork", pd.Series(dtype=str)).apply(normalize_remote)
    df["JobSatClean"] = df.get("JobSat", pd.Series(dtype=str)).apply(normalize_jobsat)
    df["ICorPMClean"] = df.get("ICorPM", pd.Series(dtype=str)).apply(normalize_text)

    ai_data = build_ai_section(df)
    work_data = build_work_section(df)
    tech_data = build_tech_section(df)
    country_data = build_country_section(df)
    metadata = build_metadata(df)

    write_json("ai_adoption_sentiment.json", ai_data)
    write_json("work_arrangement_satisfaction.json", work_data)
    write_json("technology_stack_compensation.json", tech_data)
    write_json("country_industry_tooling.json", country_data)
    write_json("metadata.json", metadata)

    print("Generated files:")
    for name in [
        "ai_adoption_sentiment.json",
        "work_arrangement_satisfaction.json",
        "technology_stack_compensation.json",
        "country_industry_tooling.json",
        "metadata.json",
    ]:
        print(f"- {name}")


if __name__ == "__main__":
    main()
