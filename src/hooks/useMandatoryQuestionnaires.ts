// src/hooks/useMandatoryQuestionnaires.ts
import { useCallback, useEffect, useState } from "react";
import {
  fetchMandatoryForms,
  fetchMandatoryStatusMap,
  combineMandatoryStatus,
  MandatoryQuestionnaireItem,
} from "../services/mandatoryQuestionnaires";

export function useMandatoryQuestionnaires(userId?: string) {
  const [items, setItems] = useState<MandatoryQuestionnaireItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setItems([]);
      setLoading(false);
      return [];
    }
    setLoading(true);
    try {
      const [forms, statusMap] = await Promise.all([
        fetchMandatoryForms(),
        fetchMandatoryStatusMap(userId),
      ]);
      const combined = combineMandatoryStatus(forms, statusMap);
      setItems(combined);
      return combined;
    } catch (error) {
      console.error("Erro ao buscar questionários obrigatórios:", error);
      return [];
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const pending = items.filter((i) => i.status !== "completed");

  return { items, pending, pendingCount: pending.length, loading, refresh };
}
