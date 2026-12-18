import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export type OutlineHeading = { id: string; text: string; level: number };

type OutlineState = {
  headings: OutlineHeading[];
  activeHeadingId: string;
};

type OutlineController = OutlineState & {
  setHeadings: (headings: OutlineHeading[]) => void;
  setActiveHeadingId: (id: string) => void;
  clear: () => void;
};

const OutlineCtx = createContext<OutlineController>({
  headings: [],
  activeHeadingId: "",
  setHeadings: () => undefined,
  setActiveHeadingId: () => undefined,
  clear: () => undefined,
});

export function OutlineProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OutlineState>({ headings: [], activeHeadingId: "" });

  const setHeadings = useCallback((headings: OutlineHeading[]) => {
    setState((prev) => {
      if (prev.headings === headings) return prev;
      return { headings, activeHeadingId: headings[0]?.id ?? "" };
    });
  }, []);

  const setActiveHeadingId = useCallback((id: string) => {
    setState((prev) => prev.activeHeadingId === id ? prev : { ...prev, activeHeadingId: id });
  }, []);

  const clear = useCallback(() => {
    setState({ headings: [], activeHeadingId: "" });
  }, []);

  const value = useMemo(() => ({ ...state, setHeadings, setActiveHeadingId, clear }), [state, setHeadings, setActiveHeadingId, clear]);

  return <OutlineCtx.Provider value={value}>{children}</OutlineCtx.Provider>;
}

export function useOutline() {
  return useContext(OutlineCtx);
}

export function useOutlinePublisher() {
  const { setHeadings, setActiveHeadingId, clear } = useContext(OutlineCtx);
  return { setHeadings, setActiveHeadingId, clear };
}
