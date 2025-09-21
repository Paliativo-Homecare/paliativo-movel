export interface UserQuestionnaire {
  questionnaireId: string;
  nonSensitiveResponses: Record<string, any>;
  createdAt: string; // ISO
  sensitiveResponses: Array<{ encryptedPayload: string; timestamp: string }>;
  responseId: string;
}
