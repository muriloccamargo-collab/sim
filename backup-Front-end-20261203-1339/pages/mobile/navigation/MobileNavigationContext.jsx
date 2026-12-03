import React, { createContext, useContext } from "react";
const MobileNavigationContext = createContext(null);
export function MobileNavigationProvider({ value, children }) { return <MobileNavigationContext.Provider value={value}>{children}</MobileNavigationContext.Provider>; }
export function useMobileNavigation() { const value = useContext(MobileNavigationContext); if (!value) throw new Error("Navegação mobile fora do MobileApp."); return value; }
