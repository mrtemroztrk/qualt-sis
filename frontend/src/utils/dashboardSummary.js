/** Summarise existing responses; no additional requests or invented activity. */
export function dashboardSummary(digest, plan, progress) {
  const items = digest.items || [];
  const measured = progress.filter(row => row.score !== null && row.score !== undefined &&
    row.target !== null && row.target !== undefined &&
    String(row.score).trim() !== '' && String(row.target).trim() !== '' &&
    Number.isFinite(Number(row.score)) && Number.isFinite(Number(row.target)));
  return {
    classes: items.filter(item => item.tool === 'schedule').length,
    exams: items.filter(item => item.tool === 'calendar').length,
    sessions: (plan.blocks || []).length,
    review: measured.length ? measured.filter(row => Number(row.score) < Number(row.target)).length : null
  };
}
