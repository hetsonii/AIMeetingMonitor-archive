export type Participant = {
    id: string;
    displayName: string;
  };
  
  // Keep per-meeting participants small 
export const MOCK_PARTICIPANTS: Record<string, Participant[]> = {
  "mtg-1001": [
    { id: "spk-ava", displayName: "Ava Patel" },
    { id: "spk-ian", displayName: "Ian Chen" },
    { id: "spk-rui", displayName: "Rui Santos" },
    { id: "spk-helena", displayName: "Helena Diaz" },
  ],
  "mtg-1002": [
    { id: "spk-priya", displayName: "Priya Malhotra" },
    { id: "spk-leo", displayName: "Leo Gruber" },
    { id: "spk-samira", displayName: "Samira Khan" },
    { id: "spk-nora", displayName: "Nora Kim" },
    { id: "spk-ethan", displayName: "Ethan Brooks" },
  ],
  "mtg-1003": [
    { id: "spk-zoe", displayName: "Zoe Miller" },
    { id: "spk-liam", displayName: "Liam Hart" },
    { id: "spk-dana", displayName: "Dana Ibarra" },
    { id: "spk-victor", displayName: "Victor Lin" },
  ],
  "mtg-1004": [
    { id: "spk-jess", displayName: "Jess Park" },
    { id: "spk-marco", displayName: "Marco Soto" },
    { id: "spk-luisa", displayName: "Luisa Becker" },
    { id: "spk-ahmed", displayName: "Ahmed Said" },
  ],
};
