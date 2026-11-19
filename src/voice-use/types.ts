export type VoiceKind = "openai" | "nova" | "polish";

export type VoiceReservation = {
  personId: string;
  day: string;
  kind: VoiceKind;
  amount: number;
};
