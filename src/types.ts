export type System = 'PAX' | 'METOD';
export type SpaceType = 'bedroom' | 'kitchen' | 'living-room' | 'hallway' | 'office' | 'utility' | 'walk-in-wardrobe' | 'custom';
export type Module = { id: string; system: System; name: string; width: number; height: number; depth: number; x: number; z: number; color: string; notes?: string; articleNo?: string; priceEur?: number; productUrl?: string };
export type Room = { name: string; type: SpaceType; width: number; height: number; depth: number };
