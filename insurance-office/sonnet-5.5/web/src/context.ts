import { createContext, useCallback, useContext } from "react";
import type { Codes, Person } from "../../shared/types";

export interface Office {
  user: Person;
  people: Person[];
  codes: Codes;
  /** Today's date on the office clock. */
  today: string;
  counts: Record<string, number>;
  cleanup: Record<string, number>;
  switchUser(id: string | null): Promise<void>;
}

export const OfficeContext = createContext<Office>(null!);
export const useOffice = () => useContext(OfficeContext);
export const useName = () => {
  const { people } = useOffice();
  return useCallback((id: string | null | undefined) => (id ? (people.find((p) => p.id === id)?.name ?? id) : "Nobody yet"), [people]);
};
