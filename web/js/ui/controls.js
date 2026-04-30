export function wireControls(initialState, onChange) {
  const includeNoAnswer = document.querySelector("#include-no-answer");
  const topCount = document.querySelector("#top-count");
  const topCountLabel = document.querySelector("#top-count-value");

  if (!includeNoAnswer || !topCount || !topCountLabel) {
    return;
  }

  includeNoAnswer.checked = initialState.includeNoAnswer;
  topCount.value = String(initialState.topCount);
  topCountLabel.textContent = String(initialState.topCount);

  includeNoAnswer.addEventListener("change", () => {
    onChange({ includeNoAnswer: includeNoAnswer.checked });
  });

  topCount.addEventListener("input", () => {
    topCountLabel.textContent = topCount.value;
    onChange({ topCount: Number(topCount.value) });
  });
}
