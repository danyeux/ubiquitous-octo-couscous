import React, { createContext, useContext, useState, useCallback } from 'react';

type ScanContextType = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setOpen: (value: boolean) => void;
  notifyCollected: () => void;
  collectedCount: number;
};

const ScanContext = createContext<ScanContextType>({
  isOpen: false,
  open: () => {},
  close: () => {},
  setOpen: () => {},
  notifyCollected: () => {},
  collectedCount: 0,
});

export function ScanProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [collectedCount, setCollectedCount] = useState(0);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const notifyCollected = useCallback(() => setCollectedCount((c) => c + 1), []);

  return (
    <ScanContext.Provider value={{ isOpen, open, close, setOpen: setIsOpen, notifyCollected, collectedCount }}>
      {children}
    </ScanContext.Provider>
  );
}

export function useScan() {
  return useContext(ScanContext);
}
