"use client";

import { createContext, useContext } from "react";

// A display flag supplied by the server. It never selects a provider.
export const SyntheticTravel = createContext(false);
export const useSyntheticTravel = () => useContext(SyntheticTravel);
