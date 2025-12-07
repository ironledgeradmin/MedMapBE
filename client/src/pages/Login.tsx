import { useState } from "react";
import { supabase, isSupabaseConfigured, fetchSupabaseConfig } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AlertCircle, Loader2 } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      // If Supabase config wasn't set at build time, try to fetch it from the server
      if (!isSupabaseConfigured) {
        console.log('Supabase not configured, fetching config from server...');
        try {
          const configResponse = await fetch('/api/config');
          const config = await configResponse.json();

          if (!config.supabaseUrl || !config.supabaseAnonKey) {
            throw new Error('Server did not provide Supabase configuration');
          }

          console.log('Supabase config received from server');
        } catch (configError: any) {
          throw new Error(
            'Unable to initialize Supabase. Please ensure VITE_SUPABASE_URL and ' +
            'VITE_SUPABASE_ANON_KEY are configured. Error: ' + configError.message
          );
        }
      }

      console.log('Attempting login with email:', email);

      // Add a timeout to prevent hanging indefinitely
      const signInPromise = supabase.auth.signInWithPassword({
        email,
        password,
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Sign in request timed out. Please check your connection and try again.')), 15000)
      );

      const { data, error } = await Promise.race([
        signInPromise,
        timeoutPromise
      ]) as any;

      if (error) {
        console.error('Sign in error:', error);
        setError(error.message);
        return;
      }

      if (data?.user) {
        console.log('Sign in successful, fetching profile...');

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();

        if (profileError) {
          console.warn('Profile fetch error:', profileError);
          setError("Failed to fetch user profile");
          return;
        }

        if (profile?.role !== "admin") {
          console.log('User is not an admin');
          await supabase.auth.signOut();
          setError("Only administrators can access this dashboard");
          return;
        }

        console.log('Login successful, redirecting...');
        toast({
          title: "Login successful",
          description: "Welcome back!",
        });

        // Use a small delay before redirect to ensure toast shows
        setTimeout(() => {
          window.location.href = "/";
        }, 300);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || "An error occurred during login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <div className="space-y-1">
            <CardTitle className="text-2xl">MedMap Admin</CardTitle>
            <CardDescription>Admin Dashboard</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="flex gap-3 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
                <div className="text-sm text-destructive">{error}</div>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-medium">
                Password
              </label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
