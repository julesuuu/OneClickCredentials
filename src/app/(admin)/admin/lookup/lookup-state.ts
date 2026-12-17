import type {
  AdminLookupKind,
  AdminLookupResult,
  LookupTab,
} from "./types";

export interface LookupSelection {
  kind: AdminLookupKind;
  id: string;
  userId: string;
  initialTab: LookupTab;
}

export interface LookupState {
  text: string;
  query: string;
  results: AdminLookupResult[] | null;
  selection: LookupSelection | null;
  tab: LookupTab;
}

export const initialLookupState: LookupState = {
  text: "",
  query: "",
  results: null,
  selection: null,
  tab: "account",
};

export type LookupAction =
  | { type: "text"; text: string }
  | { type: "results"; query: string; results: AdminLookupResult[] }
  | { type: "select"; result: AdminLookupResult }
  | { type: "tab"; tab: LookupTab }
  | { type: "close" };

export function lookupTabForKind(kind: AdminLookupKind): LookupTab {
  if (kind === "student") return "account";
  if (kind === "request") return "requests";
  return "appointments";
}

export function recordHrefForSelection(
  selection: Pick<LookupSelection, "kind" | "id" | "userId">,
): string {
  if (selection.kind === "student") {
    return `/admin/accounts?account=${selection.userId}`;
  }
  if (selection.kind === "request") {
    return `/admin/requests?request=${selection.id}`;
  }
  return `/admin/appointments?booking=${selection.id}`;
}

export function lookupReducer(
  state: LookupState,
  action: LookupAction,
): LookupState {
  switch (action.type) {
    case "text": {
      const query = action.text.trim();
      return {
        text: action.text,
        query,
        results: null,
        selection: null,
        tab: "account",
      };
    }
    case "results": {
      if (action.query !== state.query) return state;
      return { ...state, results: action.results };
    }
    case "select": {
      const initialTab = lookupTabForKind(action.result.kind);
      return {
        ...state,
        selection: {
          kind: action.result.kind,
          id: action.result.id,
          userId: action.result.userId,
          initialTab,
        },
        tab: initialTab,
      };
    }
    case "tab":
      return { ...state, tab: action.tab };
    case "close":
      return { ...state, selection: null, tab: "account" };
  }
}
