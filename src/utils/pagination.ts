// Paginação de questionários — ver checklist de paridade também em
// homecare-paliative-web/src/utils/pagination.ts:
// (1) !isPaginated => 1 campo por página, sempre, sem exceção.
// (2) pageBreakBefore explícito vence dados legados assim que QUALQUER campo o tiver.
// (3) ordem de fallback legado: separatedByQuestion antes de questionsPerPage.
// (4) step_choice sempre isolado (o campo em si E o campo seguinte sempre iniciam nova página).
// (5) não muta o array de entrada.

export function computeQuestionnairePages(
  fields: any[],
  form: { isPaginated?: boolean; separatedByQuestion?: boolean; questionsPerPage?: number | null } | null | undefined
): any[][] {
  if (!form?.isPaginated) return fields.map((f) => [f]);

  const hasExplicitBreaks = fields.some((f) => f?.pageBreakBefore);

  const startsNewPageLegacy = (index: number): boolean => {
    if (hasExplicitBreaks) return !!fields[index]?.pageBreakBefore;
    if (form.separatedByQuestion) return true;
    if (typeof form.questionsPerPage === "number" && form.questionsPerPage > 0) {
      return index % form.questionsPerPage === 0;
    }
    return false;
  };

  const pages: any[][] = [];
  let current: any[] = [];

  fields.forEach((field, i) => {
    const prev = fields[i - 1];
    const startsNewPage =
      i > 0 && (startsNewPageLegacy(i) || field?.type === "step_choice" || prev?.type === "step_choice");

    if (startsNewPage && current.length) {
      pages.push(current);
      current = [];
    }
    current.push(field);
  });

  if (current.length) pages.push(current);
  return pages;
}
