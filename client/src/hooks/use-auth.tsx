import { createContext, useContext, useEffect, useState } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: any | null;
  isAdmin: boolean;
  isLoading: boolean;
  impersonatingUser: any | null;
  impersonateUser: (userId: string) => Promise<void>;
  clearImpersonation: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [impersonatingUser, setImpersonatingUser] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        console.log('Starting auth initialization...');

        // Try to get session with a timeout of 20 seconds
        // Network requests to Supabase can be slow due to geographic distance
        const getSessionWithTimeout = async () => {
          return Promise.race([
            supabase.auth.getSession(),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('Auth check timeout')), 20000)
            )
          ]);
        };

        const { data: { session } } = await getSessionWithTimeout() as any;

        if (!isMounted) return;

        console.log('Session check completed:', session ? 'authenticated' : 'not authenticated');
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          try {
            console.log('Fetching profile for user:', session.user.id);
            const { data: profileData, error } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", session.user.id)
              .single();

            if (error) {
              console.warn('Profile fetch error:', error);
            }

            if (isMounted) {
              setProfile(profileData);
            }
          } catch (error) {
            console.warn('Failed to fetch profile:', error);
            if (isMounted) {
              setProfile(null);
            }
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (isMounted) {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          try {
            const { data: profileData } = await supabase
              .from("profiles")
              .select("*")
              .eq("id", session.user.id)
              .single();
            if (isMounted) {
              setProfile(profileData);
            }
          } catch (error) {
            console.warn('Failed to fetch profile on auth change:', error);
            if (isMounted) {
              setProfile(null);
            }
          }
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  const impersonateUser = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();
    setImpersonatingUser(data);
  };

  const clearImpersonation = () => {
    setImpersonatingUser(null);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setImpersonatingUser(null);
  };

  const isAdmin = profile?.role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isAdmin,
        isLoading,
        impersonatingUser,
        impersonateUser,
        clearImpersonation,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
