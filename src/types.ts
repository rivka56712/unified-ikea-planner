export type System = 'PAX' | 'METOD';
export type Module = { id: string; system: System; name: string; width: number; height: number; depth: number; x: number; color: string; notes?: string };
export type Room = { width: number; height: number; depth: number; leftClearance: number; rightClearance: number };
