import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getProfile, updateProfile } from "@/lib/data/profile";
import type { CurrencyCode } from "@/lib/currency";

interface ProfileContextType {
  displayName: string | null;
  currency: CurrencyCode;
  loading: boolean;
  setDisplayName: (name: string) => Promise<void>;
  setCurrency: (currency: CurrencyCode) => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [displayName, setDisplayNameState] = useState<string | null>(null);
  const [currency, setCurrencyState] = useState<CurrencyCode>("SEK");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getProfile()
      .then((profile) => {
        setDisplayNameState(profile.display_name);
        setCurrencyState(profile.currency);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const setDisplayName = async (name: string) => {
    await updateProfile({ display_name: name });
    setDisplayNameState(name);
  };

  const setCurrency = async (next: CurrencyCode) => {
    await updateProfile({ currency: next });
    setCurrencyState(next);
  };

  return (
    <ProfileContext.Provider value={{ displayName, currency, loading, setDisplayName, setCurrency }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error("useProfile must be used within ProfileProvider");
  }
  return context;
}
