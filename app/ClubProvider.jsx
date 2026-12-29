"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { closed, endTime } from "./turns";

const ClubContext = createContext(null);

export function ClubProvider({ children }) {
  const [data, set] = useState(null);
  const [now, setNow] = useState(Date.now);
  const refresh = useRef(null);
  useEffect(() => {
    const timer = setInterval(() => refresh.current?.(), 15000);
    return () => clearInterval(timer);
  }, []);
  function updateData(next) {
    setNow(next.serverNow ?? Date.now());
    set(next);
  }
  useEffect(() => {
    if (!data) return;
    const nextEnd = Math.min(
      ...data.events.filter((e) => !closed(e, now)).map(endTime),
    );
    if (!Number.isFinite(nextEnd)) return;
    const delay = Math.min(nextEnd - now, 2147483647);
    const timer = setTimeout(() => setNow(now + delay), delay);
    return () => clearTimeout(timer);
  }, [data, now]);
  const pending = useRef(0),
    saving = useRef(false);

  return (
    <ClubContext.Provider
      value={{ data, now, updateData, pending, saving, refresh }}
    >
      {children}
    </ClubContext.Provider>
  );
}

export function useClub() {
  return useContext(ClubContext);
}
