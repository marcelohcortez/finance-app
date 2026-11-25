import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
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
      <Route path={"/"} component={ProtectedHome} />
      <Route path={"/login"} component={LoginRoute} />
      {/* Settings and Admin are sections inside Home now, not separate pages - redirect anyone with an old link. */}
      <Route path={"/settings"}><Redirect to="/" /></Route>
      <Route path={"/admin"}><Redirect to="/" /></Route>
      <Route path={"/oauth/authorize"} component={OAuthAuthorize} />
      {/* Public - no auth check. Enable Banking's review process and bank consent screens need
          to open these without being signed into the app. */}
      <Route path={"/privacy"} component={Privacy} />
      <Route path={"/terms"} component={Terms} />
      <Route path={"/404"} component={NotFound} />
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
            <TooltipProvider>
              <Toaster />
              <Router />
            </TooltipProvider>
          </ProfileProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
