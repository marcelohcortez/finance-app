import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Router as WouterRouter, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { isNativeApp } from "@/lib/native";
import ErrorBoundary from "./components/ErrorBoundary";
import UpdateBanner from "./components/UpdateBanner";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { MoneyVisibilityProvider } from "./contexts/MoneyVisibilityContext";
import { ProfileProvider } from "./contexts/ProfileContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Login from "./pages/Login";
import OAuthAuthorize from "./pages/OAuthAuthorize";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";

function ProtectedHome() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Redirect to="/login" />;
  return <Home />;
}

// Only ever follow a same-origin relative path, never an absolute or protocol-relative URL,
// so this can't be turned into an open redirect via a crafted ?next= value.
function safeNext(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/";
}

function LoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Redirect to={safeNext(new URLSearchParams(window.location.search).get("next"))} />;
  return <Login />;
}

function Router() {
  return (
    <Switch>
      <Route path={"/login"} component={LoginRoute} />
      <Route path={"/oauth/authorize"} component={OAuthAuthorize} />
      {/* Public - no auth check. Enable Banking's review process and bank consent screens need
          to open these without being signed into the app. */}
      <Route path={"/privacy"} component={Privacy} />
      <Route path={"/terms"} component={Terms} />
      <Route path={"/404"} component={NotFound} />
      {/* The dashboard's own tabs, each a real URL (so a refresh/bookmark/back-button stays on the
          same tab instead of always landing on Overview) - Home.tsx reads which one from the path
          itself via wouter's useLocation, these routes just need to all resolve to it. Keep this
          list in sync with the `section` values in Home.tsx's navItems/selectSection. */}
      <Route path={"/"} component={ProtectedHome} />
      <Route path={"/accounts"} component={ProtectedHome} />
      <Route path={"/bills"} component={ProtectedHome} />
      <Route path={"/transactions"} component={ProtectedHome} />
      <Route path={"/investments"} component={ProtectedHome} />
      <Route path={"/tips"} component={ProtectedHome} />
      <Route path={"/settings"} component={ProtectedHome} />
      <Route path={"/admin"} component={ProtectedHome} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <AuthProvider>
          <ProfileProvider>
            <MoneyVisibilityProvider>
              <TooltipProvider>
                <Toaster />
                <UpdateBanner />
                {/* Inside the phone app the pages are local files with no server to answer a path like
                    /bills, so it routes with a hash (#/bills). The web version keeps normal paths. */}
                <WouterRouter hook={isNativeApp() ? useHashLocation : undefined}>
                  <Router />
                </WouterRouter>
              </TooltipProvider>
            </MoneyVisibilityProvider>
          </ProfileProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
