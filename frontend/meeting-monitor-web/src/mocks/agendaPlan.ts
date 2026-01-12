export type AgendaItemPlan = { title: string; plannedMin: number };

export const MOCK_AGENDA_PLAN: Record<string, AgendaItemPlan[]> = {
  "mtg-1001": [
    { title: "Review backlog", plannedMin: 15 },
    { title: "Estimate stories", plannedMin: 15 },
    { title: "Assign owners", plannedMin: 15 },
  ],
  "mtg-1002": [
    { title: "ASR streaming", plannedMin: 20 },
    { title: "Agenda tracking", plannedMin: 15 },
    { title: "Alert policy", plannedMin: 25 },
  ],
  "mtg-1003": [
    { title: "Introductions", plannedMin: 10 },
    { title: "Success criteria", plannedMin: 10 },
    { title: "Next steps", plannedMin: 10 },
  ],
};
