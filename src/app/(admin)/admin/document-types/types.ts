export interface DocumentTypeRow {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  requestCount: number;
}

export type ActionResult =
  | { success: true }
  | { success: false; error: string };
